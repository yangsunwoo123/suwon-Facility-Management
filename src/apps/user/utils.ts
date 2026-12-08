/**
 * 사용자 앱 공용 헬퍼 (순수 함수 · 상수). 컴포넌트는 components.tsx 에.
 */
import { BUILDINGS, DEPARTMENTS, ZONES } from '../../data/campus';
import { addReport, updateReport, uploadReportImage } from '../../data/store';
import type { AiAnalysis, DepartmentId, IssueCategory, IssueReport, Priority, ReportSource, GeoFix } from '../../data/types';

export const USER_ACCOUNTS: Record<string, string> = {
  user1: '1234',
  user2: '1234',
  user3: '1234',
  user4: '1234',
  user5: '1234',
};

export const DEMO_ACCOUNTS = Object.keys(USER_ACCOUNTS).map((id, i) => ({
  id,
  pw: USER_ACCOUNTS[id],
  label: `재학생 데모 ${i + 1}`,
}));

export const PRIORITY_OPTIONS: { id: Priority; label: string }[] = [
  { id: 'low', label: '낮음' },
  { id: 'medium', label: '보통' },
  { id: 'high', label: '긴급' },
];

export const PRIORITY_LABEL: Record<Priority, string> = { low: '낮음', medium: '보통', high: '긴급' };

export function relativeTime(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return '방금 전';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
}

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function buildingOf(id: string) {
  return BUILDINGS.find(b => b.id === id);
}

export function zoneOf(zoneId: string) {
  return ZONES.find(z => z.id === zoneId);
}

export function deptOf(id: DepartmentId | '') {
  return DEPARTMENTS.find(d => d.id === id);
}

/** 짧은 구역 이름: "1구역" */
export function zoneShort(zoneId: string): string {
  const z = zoneOf(zoneId);
  return z ? z.name.split('·')[0].replace(' 구역', '').trim() : '';
}

export function placeLabel(r: Pick<IssueReport, 'buildingName' | 'floor' | 'location'>): string {
  return [r.buildingName, r.floor ? `${r.floor}` : '', r.location].filter(Boolean).join(' · ');
}

export function isActiveReport(r: IssueReport): boolean {
  return r.status !== '완료';
}

/** 예상 1차 응답 안내 — 긴급/소방은 24시간, 그 외 48시간 */
export function expectedResponse(department: DepartmentId, priority: Priority): string {
  return priority === 'high' || department === 'fire' ? '24시간 내' : '48시간 내';
}

export interface NewReportInput {
  reporter: string;
  title: string;
  description: string;
  category: IssueCategory | '';
  department: DepartmentId;
  buildingId: string;
  location?: string;
  floor?: string;
  priority?: Priority;
  imageUrl?: string;
  source: ReportSource;
  aiAnalysis?: AiAnalysis;
  geo?: GeoFix;
}

/** 신고 객체 생성 — 접수 규칙(상태/1차승인/구역)은 여기서만 결정 */
export function buildReport(i: NewReportInput): IssueReport {
  const b = i.buildingId ? buildingOf(i.buildingId) : undefined;
  const now = new Date().toISOString();
  return {
    id: `RPT-U${Date.now()}`,
    title: i.title.trim(),
    category: i.category || '기타',
    description: i.description.trim(),
    buildingId: b?.id ?? 'outdoor',
    buildingName: b?.name ?? '캠퍼스 외부',
    zone: b?.zone ?? 'F',
    department: i.department,
    midStatus: i.department === 'general' ? '1차승인' : '검토중',
    status: '접수됨',
    reportedBy: i.reporter,
    reportedAt: now,
    updatedAt: now,
    location: i.location?.trim() || undefined,
    floor: i.floor?.trim() || undefined,
    priority: i.priority ?? 'medium',
    comments: [],
    imageUrl: i.imageUrl || undefined,
    source: i.source,
    aiAnalysis: i.aiAnalysis,
    geo: i.geo,
  };
}

/** 저장 + (클라우드 모드면) 사진 업로드 후 URL 교체 */
export function submitReport(report: IssueReport): void {
  addReport(report);
  const img = report.imageUrl;
  if (img && img.startsWith('data:')) {
    uploadReportImage(img, report.id)
      .then(url => { if (url !== img) updateReport(report.id, { imageUrl: url }); })
      .catch(() => { /* data URL 유지 */ });
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}
