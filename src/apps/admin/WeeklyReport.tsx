import { useEffect, useMemo, useState } from 'react';
import { Sparkles, ChevronRight, Printer, CloudOff, CircleCheck, Clock, Inbox, Siren, ListChecks, FileText } from 'lucide-react';
import { Card, SectionTitle, Button, Badge, EmptyState, AiBadge, TopBar, StatTile, Skeleton } from '../../components/ui';
import type { IssueReport, MaintenanceReport, IssueCategory, DepartmentId } from '../../data/types';
import { CATEGORIES, DEPARTMENTS } from '../../data/campus';
import { aiAvailable, RISK_LEVELS, riskColor } from '../../ai';
import { Section } from './shared';
import { ADMIN_COLOR } from './accounts';

const PROGRESS = ['신고 데이터 집계 중…', '건물 위험도 계산 중…', '요약과 권고사항 작성 중…', '리포트 저장 중…'];

export function ModelBadge({ model }: { model: string }) {
  const isAi = model !== 'offline-template';
  return isAi ? <AiBadge label={`Gemini`} /> : <Badge size="xs" color="#64748b" bg="#f1f5f9">템플릿</Badge>;
}

function fmtRange(a: string, b: string) {
  const f = (s: string) => { const d = new Date(s); return `${d.getMonth() + 1}.${d.getDate()}`; };
  return `${f(a)} ~ ${f(b)}`;
}

// ── 목록 ────────────────────────────────────────────────────────
export function ReportHub({
  saved, scopedReports, onGenerate, generating, onOpen,
}: {
  saved: MaintenanceReport[];
  scopedReports: IssueReport[];
  onGenerate: () => Promise<void>;
  generating: boolean;
  onOpen: (r: MaintenanceReport) => void;
}) {
  const [step, setStep] = useState(0);
  const [wasGenerating, setWasGenerating] = useState(generating);
  if (generating !== wasGenerating) { setWasGenerating(generating); setStep(0); }
  useEffect(() => {
    if (!generating) return;
    const t = window.setInterval(() => setStep(s => Math.min(PROGRESS.length - 1, s + 1)), 900);
    return () => window.clearInterval(t);
  }, [generating]);

  const open = scopedReports.filter(r => r.status !== '완료').length;
  const ai = aiAvailable();

  return (
    <div className="mx-auto max-w-[1100px] pb-10">
      <Section className="pt-4">
        <div className="rounded-xl3 p-5 text-white relative overflow-hidden animate-fade-up ai-gradient">
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10" />
          <div className="absolute right-8 bottom-[-40px] w-32 h-32 rounded-full bg-white/10" />
          <div className="relative">
            <div className="flex items-center gap-2 text-[12px] font-bold text-white/80"><Sparkles size={14} /> AI 주간 예방정비 리포트</div>
            <h2 className="mt-1.5 text-[20px] font-extrabold tracking-tight leading-snug">이번 주 데이터로<br className="md:hidden" /> 다음 주 점검을 계획하세요</h2>
            <p className="mt-1.5 text-[12.5px] text-white/80">신고 통계 · 건물 위험도 · 권고사항을 한 장으로 정리합니다. 현재 범위 신고 {scopedReports.length}건 (미해결 {open}건)</p>
            <Button
              size="lg"
              className="mt-4 !bg-white !text-ai-ink !shadow-none w-full md:w-auto"
              variant="secondary"
              loading={generating}
              icon={<Sparkles size={16} />}
              onClick={onGenerate}
            >
              {generating ? PROGRESS[step] : '이번 주 리포트 생성'}
            </Button>
            {!ai && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-bold bg-white/15 rounded-full px-2.5 h-7"><CloudOff size={12} /> AI 미연결 — 통계 기반 템플릿으로 작성됩니다</p>
            )}
          </div>
        </div>
      </Section>

      <Section className="pt-6">
        <SectionTitle>저장된 리포트 <span className="text-ink-4 text-[13px] ml-1">{saved.length}</span></SectionTitle>
        {generating && (
          <Card className="mb-2.5 animate-fade-in">
            <div className="flex items-center gap-3">
              <Skeleton className="w-11 h-11 rounded-xl" />
              <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
            </div>
          </Card>
        )}
        {saved.length === 0 && !generating ? (
          <Card><EmptyState icon={<FileText size={28} />} title="아직 리포트가 없습니다" desc="위 버튼으로 이번 주 리포트를 생성하면 여기에 저장됩니다." /></Card>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {saved.map((r, i) => (
              <button key={r.id} onClick={() => onOpen(r)} className="press w-full text-left bg-white border border-line rounded-xl2 shadow-card p-4 flex items-center gap-3 animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
                <span className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: r.model === 'offline-template' ? '#64748b' : 'linear-gradient(135deg,#6d28d9,#2563eb)' }}><FileText size={18} /></span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-[14.5px] font-extrabold text-ink">{fmtRange(r.weekStart, r.weekEnd)}</span>
                    <ModelBadge model={r.model} />
                  </span>
                  <span className="block text-xs text-ink-3 mt-0.5 truncate">
                    신규 {r.stats.newCount} · 완료 {r.stats.resolvedCount} · 미해결 {r.stats.openCount} · 핫스팟 {r.hotspots.length}
                  </span>
                  <span className="block text-[11px] text-ink-4 mt-1">{new Date(r.generatedAt).toLocaleString('ko-KR')} · {r.generatedBy}</span>
                </span>
                <ChevronRight size={18} className="text-ink-4 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

// ── 리포트 상세 ─────────────────────────────────────────────────
export function ReportView({ report, onBack }: { report: MaintenanceReport; onBack: () => void }) {
  const r = report;
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const isAi = r.model !== 'offline-template';
  const cats = useMemo(() => (Object.entries(r.stats.byCategory) as [IssueCategory, number][]).sort((a, b) => b[1] - a[1]), [r]);
  const depts = useMemo(() => (Object.entries(r.stats.byDepartment) as [DepartmentId, number][]).sort((a, b) => b[1] - a[1]), [r]);
  const catMax = Math.max(1, ...cats.map(c => c[1]));
  const doneCount = Object.values(checked).filter(Boolean).length;

  return (
    <div className="pb-10 print-report">
      <style>{`@media print {
        .print-report { padding: 0 !important; }
        .print-report .shadow-card { box-shadow: none !important; }
        .print-report .animate-fade-up { animation: none !important; opacity: 1 !important; }
        .print-report section { padding-left: 0 !important; padding-right: 0 !important; }
        .print-report .avoid-break { break-inside: avoid; }
      }`}</style>
      <TopBar
        title="주간 예방정비 리포트"
        subtitle={`${r.weekStart} ~ ${r.weekEnd}`}
        onBack={onBack}
        className="no-print"
        right={<Button size="sm" variant="secondary" icon={<Printer size={14} />} onClick={() => window.print()}>인쇄</Button>}
      />

      <div className="mx-auto max-w-[1100px]">
        <Section className="pt-4">
          <Card className="animate-fade-up avoid-break">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11.5px] font-bold text-ink-3">수원대학교 시설관리 · 주간 예방정비 리포트</div>
                <h1 className="text-[22px] font-extrabold tracking-tight text-ink mt-0.5">{fmtRange(r.weekStart, r.weekEnd)} <span className="text-ink-4 text-[15px] font-bold">({new Date(r.weekEnd).getFullYear()})</span></h1>
                <div className="text-[12px] text-ink-3 mt-1">생성 {new Date(r.generatedAt).toLocaleString('ko-KR')} · {r.generatedBy}</div>
              </div>
              <ModelBadge model={r.model} />
            </div>
            {!isAi && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-ink-2 bg-surface-3 rounded-xl px-3 py-2"><CloudOff size={13} /> AI 미연결 — 통계 기반 템플릿으로 작성됨</p>
            )}
          </Card>
        </Section>

        <Section className="pt-3">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            {[
              { label: '신규 접수', value: r.stats.newCount, color: '#1a56db', icon: <Inbox size={15} /> },
              { label: '처리 완료', value: r.stats.resolvedCount, color: ADMIN_COLOR, icon: <CircleCheck size={15} /> },
              { label: '미해결', value: r.stats.openCount, color: '#0f172a', icon: <ListChecks size={15} /> },
              { label: '긴급 미해결', value: r.stats.highOpenCount, color: '#dc2626', icon: <Siren size={15} /> },
              { label: '평균 처리', value: r.stats.avgResolutionHours === null ? '-' : r.stats.avgResolutionHours >= 48 ? `${Math.round(r.stats.avgResolutionHours / 24 * 10) / 10}일` : `${r.stats.avgResolutionHours}h`, color: '#d97706', icon: <Clock size={15} /> },
            ].map((t, i) => (
              <div key={t.label} className="animate-fade-up avoid-break" style={{ animationDelay: `${60 + i * 40}ms` }}>
                <StatTile label={t.label} value={t.value} color={t.color} icon={t.icon} />
              </div>
            ))}
          </div>
        </Section>

        <div className="md:grid md:grid-cols-2 md:gap-6 md:items-start">
          <div>
            <Section className="pt-6">
              <SectionTitle><span className="inline-flex items-center gap-1.5">{isAi && <Sparkles size={15} className="text-ai-from" />} 요약</span></SectionTitle>
              <Card className="animate-fade-up avoid-break" style={{ animationDelay: '200ms' }}>
                <p className="text-[14.5px] text-ink-2 leading-[1.75] whitespace-pre-wrap">{r.summary}</p>
              </Card>
            </Section>

            <Section className="pt-6">
              <SectionTitle action={<span className="text-[12px] font-bold text-ink-4 tabular-nums no-print">{doneCount}/{r.recommendations.length} 완료</span>}>다음 주 권고사항</SectionTitle>
              <Card padded={false} className="divide-y divide-line overflow-hidden animate-fade-up avoid-break" style={{ animationDelay: '240ms' }}>
                {r.recommendations.length === 0 ? (
                  <p className="text-[13px] text-ink-4 text-center py-6">권고사항이 없습니다</p>
                ) : r.recommendations.map((rec, i) => {
                  const on = !!checked[i];
                  return (
                    <label key={i} className="flex items-start gap-3 px-4 py-3.5 cursor-pointer hover:bg-surface-2">
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => setChecked(c => ({ ...c, [i]: !on }))} />
                      <span className="mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition" style={{ borderColor: on ? ADMIN_COLOR : '#cbd5e1', background: on ? ADMIN_COLOR : '#fff' }}>
                        {on && <CircleCheck size={16} color="#fff" />}
                      </span>
                      <span className={`text-[14px] leading-relaxed ${on ? 'text-ink-4 line-through' : 'text-ink'}`}>{rec}</span>
                    </label>
                  );
                })}
              </Card>
            </Section>
          </div>

          <div>
            <Section className="pt-6">
              <SectionTitle>위험 건물 (핫스팟)</SectionTitle>
              <Card padded={false} className="overflow-hidden animate-fade-up avoid-break" style={{ animationDelay: '280ms' }}>
                {r.hotspots.length === 0 ? (
                  <p className="text-[13px] text-ink-4 text-center py-6">경고 단계 건물이 없습니다</p>
                ) : (
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="text-[11px] text-ink-4 font-bold text-left">
                        <th className="px-4 py-2.5">건물</th>
                        <th className="px-2 py-2.5 w-[38%]">위험도</th>
                        <th className="px-2 py-2.5 text-right tabular-nums">미해결</th>
                        <th className="px-4 py-2.5 text-right tabular-nums">긴급</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {r.hotspots.map(h => (
                        <tr key={h.buildingId}>
                          <td className="px-4 py-3">
                            <div className="font-bold text-ink truncate max-w-[150px]">{h.buildingName}</div>
                            <div className="text-[11px] text-ink-4">{h.zone}구역 · {RISK_LEVELS[h.level].label}</div>
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center gap-2">
                              <span className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${h.score}%`, background: riskColor(h.score, 1) }} /></span>
                              <span className="w-7 text-right font-extrabold tabular-nums" style={{ color: riskColor(h.score, 1) }}>{h.score}</span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right tabular-nums font-bold text-ink">{h.openCount}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold" style={{ color: h.highCount ? '#dc2626' : '#94a3b8' }}>{h.highCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </Section>

            <Section className="pt-6">
              <SectionTitle>신규 신고 분포</SectionTitle>
              <Card className="animate-fade-up avoid-break" style={{ animationDelay: '320ms' }}>
                {cats.length === 0 ? (
                  <p className="text-[13px] text-ink-4 text-center py-3">이번 주 신규 신고가 없습니다</p>
                ) : (
                  <div className="space-y-2.5">
                    {cats.map(([c, n]) => {
                      const cat = CATEGORIES.find(x => x.id === c);
                      return (
                        <div key={c} className="flex items-center gap-3">
                          <span className="w-24 text-[12.5px] font-bold text-ink-2 truncate">{cat?.icon} {c}</span>
                          <span className="flex-1 h-2.5 rounded-full bg-surface-3 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(n / catMax) * 100}%`, background: cat?.color ?? '#64748b' }} /></span>
                          <span className="w-6 text-right text-[13px] font-extrabold tabular-nums text-ink">{n}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {depts.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-line flex flex-wrap gap-1.5">
                    {depts.map(([d, n]) => {
                      const dept = DEPARTMENTS.find(x => x.id === d);
                      return <Badge key={d} color={dept?.color} bg={(dept?.color ?? '#64748b') + '18'}>{dept?.icon} {dept?.name} {n}</Badge>;
                    })}
                  </div>
                )}
              </Card>
            </Section>
          </div>
        </div>

        <Section className="pt-6 no-print">
          <Button full size="lg" variant="secondary" icon={<Printer size={17} />} onClick={() => window.print()}>인쇄 / PDF 저장</Button>
        </Section>
      </div>
    </div>
  );
}
