import { useMemo, useState } from 'react';
import { ChevronRight, Info, MapPin, Sparkles, ClipboardList } from 'lucide-react';
import { Card, SectionTitle, Chip, Sheet, Badge, EmptyState, StatusBadge, PriorityBadge, Button } from '../../components/ui';
import { BUILDINGS, ZONES } from '../../data/campus';
import type { BuildingRisk, IssueReport, RiskLevel, ZoneId } from '../../data/types';
import { computeBuildingRisks, riskColor, RISK_LEVELS, buildingBriefing, type BuildingBriefing } from '../../ai';
import { Section, AgePill, ReportThumb, DraftMark } from './shared';
import { toast } from '../../lib/notify';
import { ADMIN_COLOR } from './accounts';

const MIN_D = 18;
const MAX_D = 56;

function ScoreRing({ score, size = 84 }: { score: number; size?: number }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = riskColor(score, 1);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`위험도 ${score}점`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f8" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${c * (score / 100)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray .5s cubic-bezier(.2,.8,.2,1)' }}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3} fontWeight={800} fill={color}>{score}</text>
    </svg>
  );
}

export default function Heatmap({
  reports, myZone, initialBuilding, onOpenReport,
}: {
  reports: IssueReport[];
  /** 구역 관리자면 해당 구역 강조 */
  myZone: ZoneId | null;
  initialBuilding?: string | null;
  onOpenReport: (r: IssueReport) => void;
}) {
  const [zone, setZone] = useState<ZoneId | 'all'>(myZone ?? 'all');
  const [selected, setSelected] = useState<string | null>(initialBuilding ?? null);
  const [loaded, setLoaded] = useState(false);
  const [briefings, setBriefings] = useState<Record<string, BuildingBriefing>>({});
  const [briefing, setBriefing] = useState<string | null>(null);

  const risks = useMemo(() => computeBuildingRisks(reports), [reports]);
  const byId = useMemo(() => new Map(risks.map(r => [r.buildingId, r])), [risks]);
  const ranked = useMemo(() => risks.filter(r => (zone === 'all' || r.zone === zone) && r.score > 0).slice(0, 10), [risks, zone]);
  const labelIds = useMemo(() => new Set(risks.filter(r => r.score > 0).slice(0, 5).map(r => r.buildingId)), [risks]);
  const sel = selected ? byId.get(selected) ?? null : null;
  const selReports = useMemo(() => sel ? reports.filter(r => r.buildingId === sel.buildingId && r.status !== '완료' && !r.duplicateOf) : [], [sel, reports]);
  const selBrief = sel ? briefings[sel.buildingId] : undefined;

  const runBriefing = async () => {
    if (!sel) return;
    const id = sel.buildingId;
    setBriefing(id);
    try {
      const b = await buildingBriefing(sel, reports);
      setBriefings(prev => ({ ...prev, [id]: b }));
      if (b.model.startsWith('offline')) toast({ title: 'AI 미연결', body: '통계 기반 요약으로 브리핑을 만들었습니다', tone: 'info' });
    } finally {
      setBriefing(null);
    }
  };

  const levelCounts = useMemo(() => {
    const c: Record<RiskLevel, number> = { low: 0, mid: 0, high: 0, critical: 0 };
    for (const r of risks) if (zone === 'all' || r.zone === zone) c[r.level]++;
    return c;
  }, [risks, zone]);

  return (
    <div className="mx-auto max-w-[1100px] pb-10">
      <div className="pt-4 flex flex-wrap gap-1.5 px-4">
        <Chip active={zone === 'all'} onClick={() => setZone('all')} color="#334155" icon={<MapPin size={13} />}>전체 캠퍼스</Chip>
        {ZONES.map(z => (
          <Chip key={z.id} active={zone === z.id} onClick={() => setZone(z.id)} color={z.color}>
            {z.id}구역{myZone === z.id ? ' · 내 구역' : ''}
          </Chip>
        ))}
      </div>

      <div className="md:grid md:grid-cols-[1fr_360px] md:gap-6 md:items-start">
        <Section className="pt-3">
          <Card padded={false} className="overflow-hidden animate-fade-up">
            <div className="relative select-none" style={{ aspectRatio: '4 / 3' }}>
              {!loaded && <div className="absolute inset-0 skeleton" />}
              <img
                src="/campus-map.jpg"
                alt="수원대학교 캠퍼스 지도"
                className="absolute inset-0 w-full h-full object-cover"
                onLoad={() => setLoaded(true)}
                draggable={false}
              />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(15,23,42,.18), rgba(15,23,42,.30))' }} />

              {BUILDINGS.map(b => {
                const rk = byId.get(b.id);
                const score = rk?.score ?? 0;
                const d = MIN_D + (MAX_D - MIN_D) * (score / 100);
                const dim = zone !== 'all' && b.zone !== zone;
                const on = selected === b.id;
                return (
                  <button
                    key={b.id}
                    onClick={() => setSelected(b.id)}
                    aria-label={`${b.name} 위험도 ${score}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center group"
                    style={{ left: `${b.x}%`, top: `${b.y}%`, width: 44, height: 44, opacity: dim ? 0.25 : 1, transition: 'opacity .25s' }}
                  >
                    {score >= 70 && !dim && (
                      <span className="absolute rounded-full animate-pulse-ring" style={{ width: d, height: d, background: riskColor(score, 0.6) }} />
                    )}
                    <span
                      className="rounded-full border-2 border-white shadow-float transition-transform group-active:scale-95"
                      style={{ width: d, height: d, background: riskColor(score, score > 0 ? 0.85 : 0.45), outline: on ? `3px solid ${ADMIN_COLOR}` : 'none', outlineOffset: 2 }}
                    />
                    {score >= 45 && d >= 30 && (
                      <span className="absolute text-white font-extrabold tabular-nums pointer-events-none" style={{ fontSize: d >= 44 ? 13 : 11 }}>{score}</span>
                    )}
                    {(labelIds.has(b.id) || on) && !dim && (
                      <span className="absolute top-full mt-0.5 whitespace-nowrap text-[10.5px] font-extrabold text-ink bg-white/95 rounded-full px-1.5 py-[1px] shadow-card pointer-events-none">
                        {b.name.length > 8 ? b.name.slice(0, 8) + '…' : b.name}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="px-4 py-3 flex items-center gap-3 flex-wrap">
              {(Object.keys(RISK_LEVELS) as RiskLevel[]).map(k => {
                const lv = RISK_LEVELS[k];
                return (
                  <span key={k} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-ink-2">
                    <span className="w-3 h-3 rounded-full" style={{ background: lv.color }} />
                    {lv.label} <span className="text-ink-4 tabular-nums">{levelCounts[k]}</span>
                  </span>
                );
              })}
              <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-ink-4"><Info size={12} /> 원 크기 = 위험도 점수</span>
            </div>
          </Card>
        </Section>

        <Section className="pt-3 md:pt-3">
          <SectionTitle>위험도 순위 {zone !== 'all' && <span className="text-ink-4 text-[13px] ml-1">{zone}구역</span>}</SectionTitle>
          {ranked.length === 0 ? (
            <Card><EmptyState title="위험 신호 없음" desc="미해결 신고가 없거나 모두 낮은 수준입니다." /></Card>
          ) : (
            <Card padded={false} className="divide-y divide-line overflow-hidden animate-fade-up" style={{ animationDelay: '80ms' }}>
              {ranked.map((b, i) => (
                <RankRow key={b.buildingId} b={b} rank={i + 1} onClick={() => setSelected(b.buildingId)} />
              ))}
            </Card>
          )}
          <p className="mt-3 text-[11.5px] text-ink-4 leading-relaxed px-1">
            점수 = 미해결 신고 가중치(긴급도·분류) + 방치 기간 + 중복 신고 + 최근 90일 재발. 0~100.
          </p>
        </Section>
      </div>

      <Sheet open={!!sel} onClose={() => setSelected(null)} title={sel?.buildingName}>
        {sel && (
          <div className="pb-2">
            <div className="flex items-center gap-4">
              <ScoreRing score={sel.score} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge color={RISK_LEVELS[sel.level].color} bg={RISK_LEVELS[sel.level].bg}>{RISK_LEVELS[sel.level].label}</Badge>
                  <Badge color="#fff" bg={ZONES.find(z => z.id === sel.zone)?.color ?? '#64748b'}>{sel.zone}구역</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[
                    { l: '미해결', v: sel.openCount },
                    { l: '긴급', v: sel.highCount },
                    { l: '평균 경과', v: `${Math.round(sel.avgAgeDays)}일` },
                  ].map(s => (
                    <div key={s.l} className="bg-surface-2 rounded-xl px-2.5 py-2">
                      <div className="text-[10.5px] font-bold text-ink-4">{s.l}</div>
                      <div className="text-[16px] font-extrabold text-ink tabular-nums leading-tight">{s.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {sel.reasons.length > 0 && (
              <div className="mt-4">
                <div className="text-[12.5px] font-bold text-ink-2 mb-1.5">위험 요인</div>
                <ul className="space-y-1.5">
                  {sel.reasons.map(reason => (
                    <li key={reason} className="flex items-start gap-2 text-[13.5px] text-ink-2">
                      <span className="mt-[7px] w-1.5 h-1.5 rounded-full shrink-0" style={{ background: riskColor(sel.score, 1) }} />
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 rounded-xl2 border border-ai-from/15 p-3.5" style={{ background: 'linear-gradient(180deg, #faf8ff 0%, #ffffff 80%)' }}>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg ai-gradient text-white flex items-center justify-center shrink-0"><ClipboardList size={15} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-extrabold text-ink">AI 점검 브리핑</div>
                  <div className="text-[11px] text-ink-3">위험 요인·미해결 신고를 묶어 현장 점검 순서를 제안합니다</div>
                </div>
              </div>
              {!selBrief ? (
                <Button variant="ai" full size="sm" className="mt-3" loading={briefing === sel.buildingId} icon={<Sparkles size={14} />} onClick={runBriefing}>
                  {briefing === sel.buildingId ? '브리핑 작성 중…' : '브리핑 만들기'}
                </Button>
              ) : (
                <div className="mt-3 space-y-2">
                  <DraftMark model={selBrief.model} loading={briefing === sel.buildingId} onRedo={runBriefing} label="AI 브리핑" hint="점검 전 참고용" />
                  <p className="text-[13px] text-ink-2 leading-relaxed">{selBrief.summary}</p>
                  {selBrief.actions.length > 0 && (
                    <ol className="space-y-1.5">
                      {selBrief.actions.map((a, i) => (
                        <li key={a} className="flex items-start gap-2 text-[13px] text-ink-2">
                          <span className="mt-0.5 w-5 h-5 rounded-full ai-gradient text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span>
                          {a}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className="text-[12.5px] font-bold text-ink-2 mb-1.5">미해결 신고 <span className="text-ink-4">{selReports.length}</span></div>
              {selReports.length === 0 ? (
                <p className="text-[13px] text-ink-4 py-3 text-center bg-surface-2 rounded-xl">미해결 신고가 없습니다</p>
              ) : (
                <div className="space-y-2">
                  {selReports.map(r => (
                    <button key={r.id} onClick={() => onOpenReport(r)} className="press w-full flex items-center gap-3 p-2.5 rounded-xl border border-line bg-white text-left">
                      <ReportThumb report={r} size={44} radius={12} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13.5px] font-bold text-ink truncate">{r.title}</span>
                        <span className="flex items-center gap-1.5 mt-1"><PriorityBadge priority={r.priority} size="xs" /><StatusBadge status={r.status} size="xs" /><AgePill iso={r.reportedAt} /></span>
                      </span>
                      <ChevronRight size={16} className="text-ink-4 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function RankRow({ b, rank, onClick }: { b: BuildingRisk; rank: number; onClick: () => void }) {
  const lv = RISK_LEVELS[b.level];
  return (
    <button onClick={onClick} className="press w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
      <span className="w-6 text-[13px] font-extrabold text-ink-4 tabular-nums text-center shrink-0">{rank}</span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2">
          <span className="text-[14px] font-bold text-ink truncate">{b.buildingName}</span>
          <Badge size="xs" color={lv.color} bg={lv.bg}>{lv.label}</Badge>
        </span>
        <span className="mt-1.5 block h-1.5 rounded-full bg-surface-3 overflow-hidden">
          <span className="block h-full rounded-full" style={{ width: `${b.score}%`, background: riskColor(b.score, 1) }} />
        </span>
        <span className="block text-[11px] text-ink-4 mt-1 truncate">미해결 {b.openCount} · 긴급 {b.highCount}{b.recurrence ? ` · 재발 ${b.recurrence}` : ''}</span>
      </span>
      <span className="text-[18px] font-extrabold tabular-nums shrink-0" style={{ color: riskColor(b.score, 1) }}>{b.score}</span>
    </button>
  );
}
