/**
 * C-1 · 건물별 위험도 점수 (히트맵용)
 *
 * score = Σ(미해결 신고 가중치) + 반복 발생 가점, 0~100 으로 캡.
 *   - 긴급도: high 30 / medium 14 / low 6
 *   - 분류 배수: 안전위험 1.5 · 전기/전력 1.3 · 수도/위생 1.2 · 그 외 1.0
 *   - 경과일: 2일당 +1 (최대 +15) — 오래 방치될수록 위험
 *   - 중복 신고("저도 겪었어요") 1건당 +4
 *   - 최근 90일 같은 건물 완료 건 1건당 +3 (재발 신호)
 */
import { BUILDINGS } from '../data/campus';
import type { BuildingRisk, IssueCategory, IssueReport, RiskLevel } from '../data/types';

const PRIORITY_W = { high: 30, medium: 14, low: 6 } as const;
const CATEGORY_MULT: Partial<Record<IssueCategory, number>> = {
  '안전위험': 1.5, '전기/전력': 1.3, '수도/위생': 1.2,
};

export const RISK_LEVELS: Record<RiskLevel, { label: string; color: string; bg: string; min: number }> = {
  low:      { label: '안정',   color: '#16a34a', bg: '#dcfce7', min: 0 },
  mid:      { label: '주의',   color: '#d97706', bg: '#fef3c7', min: 20 },
  high:     { label: '경고',   color: '#ea580c', bg: '#ffedd5', min: 45 },
  critical: { label: '위험',   color: '#dc2626', bg: '#fee2e2', min: 70 },
};

export function riskLevel(score: number): RiskLevel {
  if (score >= 70) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 20) return 'mid';
  return 'low';
}

/** 히트맵 색상: 점수 0~100 → 초록→노랑→주황→빨강, 알파 포함 rgba */
export function riskColor(score: number, alpha = 0.55): string {
  const s = Math.max(0, Math.min(100, score)) / 100;
  // 0: (34,197,94) 0.5: (245,158,11) 1: (220,38,38)
  const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
  const [r, g, b] = s < 0.5
    ? [lerp(34, 245, s * 2), lerp(197, 158, s * 2), lerp(94, 11, s * 2)]
    : [lerp(245, 220, (s - 0.5) * 2), lerp(158, 38, (s - 0.5) * 2), lerp(11, 38, (s - 0.5) * 2)];
  return `rgba(${r},${g},${b},${alpha})`;
}

const DAY = 86_400_000;

export function computeBuildingRisks(reports: IssueReport[], now = new Date()): BuildingRisk[] {
  const nowMs = now.getTime();
  return BUILDINGS.map(b => {
    const mine = reports.filter(r => r.buildingId === b.id && r.midStatus !== '반려' && !r.duplicateOf);
    const open = mine.filter(r => r.status !== '완료');
    const recent = mine.filter(r => r.status === '완료' && nowMs - new Date(r.updatedAt).getTime() < 90 * DAY);

    let score = 0;
    const categories: Partial<Record<IssueCategory, number>> = {};
    let ageSum = 0;
    for (const r of open) {
      const ageDays = Math.max(0, (nowMs - new Date(r.reportedAt).getTime()) / DAY);
      ageSum += ageDays;
      const base = PRIORITY_W[r.priority] * (CATEGORY_MULT[r.category] ?? 1);
      score += base + Math.min(15, Math.floor(ageDays / 2)) + (r.duplicateCount ?? 0) * 4;
      categories[r.category] = (categories[r.category] ?? 0) + 1;
    }
    score += recent.length * 3;
    score = Math.round(Math.min(100, score));

    const highCount = open.filter(r => r.priority === 'high').length;
    const avgAgeDays = open.length ? Math.round((ageSum / open.length) * 10) / 10 : 0;

    const reasons: string[] = [];
    if (highCount) reasons.push(`긴급 신고 ${highCount}건 미해결`);
    if (categories['안전위험']) reasons.push(`안전위험 ${categories['안전위험']}건`);
    if (categories['전기/전력']) reasons.push(`전기 관련 ${categories['전기/전력']}건`);
    if (avgAgeDays >= 7) reasons.push(`평균 ${Math.round(avgAgeDays)}일 방치`);
    const dup = open.reduce((s, r) => s + (r.duplicateCount ?? 0), 0);
    if (dup) reasons.push(`중복 신고 ${dup}회 (체감 불편 ↑)`);
    if (recent.length >= 2) reasons.push(`90일 내 ${recent.length}건 재발`);

    return {
      buildingId: b.id, buildingName: b.name, zone: b.zone,
      score, level: riskLevel(score),
      openCount: open.length, highCount, avgAgeDays,
      recurrence: recent.length, categories, reasons,
    };
  }).sort((a, b) => b.score - a.score);
}
