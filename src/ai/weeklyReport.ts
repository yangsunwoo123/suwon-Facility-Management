/**
 * C-1 · AI 주간 예방정비 리포트
 *
 * 통계·위험도는 코드로 계산하고(검증 가능), Gemini는 "요약 문장 + 권고 3~5개"만 쓴다.
 * AI 미연결이면 템플릿 문장으로 같은 구조의 리포트를 만든다.
 */
import type { DepartmentId, IssueCategory, IssueReport, MaintenanceReport } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';
import { computeBuildingRisks, RISK_LEVELS } from './risk';

const DAY = 86_400_000;
const DEPT_NAME: Record<DepartmentId, string> = { env: '환경관리팀', elec: '전기팀', fire: '소방팀', general: '일반관리팀' };

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeWeeklyStats(reports: IssueReport[], weekEnd: Date): MaintenanceReport['stats'] & { weekStart: string; weekEnd: string } {
  const end = new Date(weekEnd); end.setHours(23, 59, 59, 999);
  const start = new Date(end.getTime() - 7 * DAY + 1);
  const inWeek = (iso?: string) => !!iso && new Date(iso) >= start && new Date(iso) <= end;

  const valid = reports.filter(r => r.midStatus !== '반려' && !r.duplicateOf);
  const newOnes = valid.filter(r => inWeek(r.reportedAt));
  const resolved = valid.filter(r => r.status === '완료' && inWeek(r.resolvedAt ?? r.updatedAt));
  const open = valid.filter(r => r.status !== '완료');

  const durations = resolved
    .map(r => (new Date(r.resolvedAt ?? r.updatedAt).getTime() - new Date(r.reportedAt).getTime()) / 3_600_000)
    .filter(h => h >= 0);
  const avgResolutionHours = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;

  const byCategory: Partial<Record<IssueCategory, number>> = {};
  const byDepartment: Partial<Record<DepartmentId, number>> = {};
  for (const r of newOnes) {
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
    byDepartment[r.department] = (byDepartment[r.department] ?? 0) + 1;
  }
  return {
    weekStart: ymd(start), weekEnd: ymd(end),
    newCount: newOnes.length, resolvedCount: resolved.length,
    openCount: open.length, highOpenCount: open.filter(r => r.priority === 'high').length,
    avgResolutionHours, byCategory, byDepartment,
  };
}

interface AiText { summary: string; recommendations: string[] }

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING', description: '3~4문장. 이번 주 핵심 흐름과 가장 시급한 건물 1~2곳' },
    recommendations: { type: 'ARRAY', items: { type: 'STRING' }, description: '다음 주 예방정비 권고 3~5개. 각 항목은 "대상 → 조치" 형태의 한 문장' },
  },
  required: ['summary', 'recommendations'],
};

function fallbackText(stats: ReturnType<typeof computeWeeklyStats>, hotspots: ReturnType<typeof computeBuildingRisks>): AiText {
  const top = hotspots.filter(h => h.score > 0).slice(0, 2);
  const topCat = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1])[0];
  const summary = [
    `이번 주 신규 신고 ${stats.newCount}건, 완료 ${stats.resolvedCount}건으로 현재 미해결 ${stats.openCount}건(긴급 ${stats.highOpenCount}건)이 남아 있음.`,
    topCat ? `가장 많은 유형은 ${topCat[0]}(${topCat[1]}건).` : '',
    top.length ? `위험도가 높은 건물은 ${top.map(h => `${h.buildingName}(${h.score}점)`).join(', ')}.` : '위험도 경고 단계 건물은 없음.',
    stats.avgResolutionHours !== null ? `평균 처리시간은 약 ${Math.round(stats.avgResolutionHours / 24 * 10) / 10}일.` : '',
  ].filter(Boolean).join(' ');

  const recs: string[] = [];
  for (const h of top) recs.push(`${h.buildingName} → ${h.reasons[0] ?? '미해결 신고'} 우선 점검 및 현장 확인`);
  if (stats.highOpenCount) recs.push(`긴급 신고 ${stats.highOpenCount}건 → 48시간 내 처리 상태 '처리중' 전환`);
  if (stats.byCategory['전기/전력']) recs.push('전기팀 → 신고 건물 분전반·조명 일괄 점검');
  if (stats.byCategory['수도/위생']) recs.push('환경관리팀 → 누수 신고 층 상·하부 배관 동반 점검');
  if (recs.length < 3) recs.push('전 구역 → QR 스티커 부착 위치 점검(신고 접근성 유지)');
  return { summary, recommendations: recs.slice(0, 5) };
}

export async function generateWeeklyReport(
  reports: IssueReport[],
  opts: { weekEnd?: Date; generatedBy?: string } = {},
): Promise<MaintenanceReport> {
  const weekEnd = opts.weekEnd ?? new Date();
  const stats = computeWeeklyStats(reports, weekEnd);
  const hotspots = computeBuildingRisks(reports, weekEnd).filter(h => h.score > 0).slice(0, 5);

  let text: AiText | null = null;
  let model = 'offline-template';
  if (aiAvailable()) {
    try {
      const prompt = [
        '당신은 대학 시설관리팀의 주간 예방정비 리포트를 쓰는 분석가입니다. 아래 데이터만 근거로 한국어 보고체로 작성하세요. 숫자를 지어내지 마세요.',
        `기간: ${stats.weekStart} ~ ${stats.weekEnd}`,
        `신규 ${stats.newCount}건 / 완료 ${stats.resolvedCount}건 / 미해결 ${stats.openCount}건 (긴급 ${stats.highOpenCount}건)`,
        `평균 처리시간: ${stats.avgResolutionHours === null ? '산출 불가' : stats.avgResolutionHours + '시간'}`,
        `분류별 신규: ${JSON.stringify(stats.byCategory)}`,
        `부서별 신규: ${JSON.stringify(Object.fromEntries(Object.entries(stats.byDepartment).map(([k, v]) => [DEPT_NAME[k as DepartmentId], v])))}`,
        '건물 위험도 상위:',
        ...hotspots.map(h => `- ${h.buildingName}: ${h.score}점(${RISK_LEVELS[h.level].label}) 미해결 ${h.openCount}건, 긴급 ${h.highCount}건, 평균 ${h.avgAgeDays}일 경과, 90일 재발 ${h.recurrence}건. 사유: ${h.reasons.join(', ') || '없음'}`),
        '미해결 신고 목록(최대 15건):',
        ...reports.filter(r => r.status !== '완료' && !r.duplicateOf).slice(0, 15).map(r => `- [${r.priority}] ${r.buildingName} ${r.location ?? ''} ${r.title} (${r.category}, ${DEPT_NAME[r.department]})`),
      ].join('\n');
      text = await generateJson<AiText>({ prompt, schema: SCHEMA, temperature: 0.4 });
      if (text) model = aiModelName();
    } catch (e) {
      console.warn('[ai] 주간 리포트 생성 실패 — 템플릿 사용', e);
    }
  }
  if (!text) text = fallbackText(stats, hotspots);

  const { weekStart, weekEnd: we, ...pureStats } = stats;
  return {
    id: `MR-${Date.now()}`,
    weekStart, weekEnd: we,
    generatedAt: new Date().toISOString(),
    generatedBy: opts.generatedBy ?? '관리자',
    model,
    summary: text.summary,
    recommendations: Array.isArray(text.recommendations) ? text.recommendations.slice(0, 5) : [],
    hotspots,
    stats: pureStats,
  };
}
