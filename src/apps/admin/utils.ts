import type { IssueReport, Priority } from '../../data/types';

// ── 시간/정렬 유틸 ───────────────────────────────────────────────
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** "방금" · "3시간 경과" · "3일 경과" */
export function ageLabel(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  if (diff < HOUR) return '방금';
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 경과`;
  return `${Math.floor(diff / DAY)}일 경과`;
}

export function ageDays(iso: string, now = Date.now()): number {
  return Math.floor(Math.max(0, now - new Date(iso).getTime()) / DAY);
}

export const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** 긴급도 ↓ 그다음 오래된 순 */
export function sortByUrgency(list: IssueReport[]): IssueReport[] {
  return [...list].sort((a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || new Date(a.reportedAt).getTime() - new Date(b.reportedAt).getTime());
}

export function sortByNewest(list: IssueReport[]): IssueReport[] {
  return [...list].sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime());
}

export function isToday(iso: string, now = new Date()): boolean {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

export function withinDays(iso: string | undefined, days: number, now = Date.now()): boolean {
  return !!iso && now - new Date(iso).getTime() < days * DAY;
}

export function fmtDateTime(iso?: string): string {
  return iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
}

export const SOURCE_LABEL = { manual: '직접 입력', ai: 'AI 사진 분석', qr: 'QR 스캔' } as const;
