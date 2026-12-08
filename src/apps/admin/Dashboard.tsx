import { useMemo } from 'react';
import { Inbox, Siren, CalendarDays, CircleCheck, ChevronRight, Megaphone, Flame } from 'lucide-react';
import { Card, SectionTitle, EmptyState, Badge } from '../../components/ui';
import { StatTile } from '../../components/ui';
import type { Announcement, IssueReport } from '../../data/types';
import { computeBuildingRisks, RISK_LEVELS, riskColor } from '../../ai';
import { ReportCard, Section } from './shared';
import { sortByUrgency, isToday, withinDays } from './utils';
import { ADMIN_COLOR } from './accounts';

export type KpiKey = 'open' | 'urgent' | 'today' | 'weekDone';

export default function Dashboard({
  reports, announcements, showZone, showDept, onKpi, onOpenReport, onOpenList, onOpenHeatmap, onOpenMore,
}: {
  reports: IssueReport[];
  announcements: Announcement[];
  showZone: boolean;
  showDept: boolean;
  onKpi: (k: KpiKey) => void;
  onOpenReport: (r: IssueReport) => void;
  onOpenList: () => void;
  onOpenHeatmap: (buildingId?: string) => void;
  onOpenMore: () => void;
}) {
  const kpi = useMemo(() => {
    const open = reports.filter(r => r.status !== '완료');
    return {
      open: open.length,
      urgent: open.filter(r => r.priority === 'high').length,
      today: reports.filter(r => isToday(r.reportedAt)).length,
      weekDone: reports.filter(r => r.status === '완료' && withinDays(r.resolvedAt ?? r.updatedAt, 7)).length,
    };
  }, [reports]);

  const queue = useMemo(() => sortByUrgency(reports.filter(r => r.status !== '완료' && !r.duplicateOf)).slice(0, 6), [reports]);
  const risks = useMemo(() => computeBuildingRisks(reports).filter(r => r.score > 0).slice(0, 3), [reports]);

  return (
    <div className="mx-auto max-w-[1100px] pb-10">
      {/* KPI */}
      <Section className="pt-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {([
            { k: 'open',     label: '미해결',     value: kpi.open,     color: '#0f172a', icon: <Inbox size={15} />,        sub: '완료 전 신고' },
            { k: 'urgent',   label: '긴급',       value: kpi.urgent,   color: '#dc2626', icon: <Siren size={15} />,        sub: '즉시 조치 필요' },
            { k: 'today',    label: '오늘 신규',  value: kpi.today,    color: '#1a56db', icon: <CalendarDays size={15} />, sub: '오늘 접수' },
            { k: 'weekDone', label: '이번주 완료', value: kpi.weekDone, color: ADMIN_COLOR, icon: <CircleCheck size={15} />, sub: '최근 7일' },
          ] as const).map((t, i) => (
            <div key={t.k} className="animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
              <StatTile label={t.label} value={t.value} sub={t.sub} color={t.color} icon={t.icon} onClick={() => onKpi(t.k)} />
            </div>
          ))}
        </div>
      </Section>

      <div className="md:grid md:grid-cols-[1fr_380px] md:gap-6 md:px-0">
        {/* 지금 처리할 것 */}
        <Section className="pt-6 md:pr-0">
          <SectionTitle
            action={<button onClick={onOpenList} className="press text-[12.5px] font-bold flex items-center" style={{ color: ADMIN_COLOR }}>전체 보기 <ChevronRight size={14} /></button>}
          >
            지금 처리할 것 <span className="text-ink-4 font-bold text-[13px] ml-1">{kpi.open}</span>
          </SectionTitle>
          {queue.length === 0 ? (
            <Card><EmptyState icon={<CircleCheck size={28} />} title="모두 처리했어요" desc="미해결 신고가 없습니다. 새 신고가 들어오면 여기에 표시됩니다." /></Card>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-1">
              {queue.map((r, i) => (
                <ReportCard
                  key={r.id}
                  report={r}
                  showZone={showZone}
                  showDept={showDept}
                  onClick={() => onOpenReport(r)}
                  className="animate-fade-up"
                  style={{ animationDelay: `${120 + i * 45}ms` }}
                />
              ))}
            </div>
          )}
        </Section>

        <div>
          {/* 위험도 상위 */}
          <Section className="pt-6 md:pl-0">
            <SectionTitle
              action={<button onClick={() => onOpenHeatmap()} className="press text-[12.5px] font-bold flex items-center" style={{ color: ADMIN_COLOR }}>히트맵 <ChevronRight size={14} /></button>}
            >
              위험도 상위 건물
            </SectionTitle>
            {risks.length === 0 ? (
              <Card className="animate-fade-up"><p className="text-[13px] text-ink-3 text-center py-2">위험 신호가 있는 건물이 없습니다</p></Card>
            ) : (
              <Card padded={false} className="divide-y divide-line animate-fade-up overflow-hidden" style={{ animationDelay: '160ms' }}>
                {risks.map((b, i) => {
                  const lv = RISK_LEVELS[b.level];
                  return (
                    <button key={b.buildingId} onClick={() => onOpenHeatmap(b.buildingId)} className="press w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                      <span className="w-7 h-7 rounded-full text-[12px] font-extrabold flex items-center justify-center text-white shrink-0" style={{ background: riskColor(b.score, 1) }}>{i + 1}</span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="text-[14px] font-bold text-ink truncate">{b.buildingName}</span>
                          <Badge size="xs" color={lv.color} bg={lv.bg}>{lv.label}</Badge>
                        </span>
                        <span className="mt-1.5 block h-1.5 rounded-full bg-surface-3 overflow-hidden">
                          <span className="block h-full rounded-full" style={{ width: `${b.score}%`, background: riskColor(b.score, 1) }} />
                        </span>
                        <span className="block text-[11px] text-ink-4 mt-1 truncate">{b.reasons[0] ?? `미해결 ${b.openCount}건`}</span>
                      </span>
                      <span className="text-[20px] font-extrabold tabular-nums shrink-0" style={{ color: riskColor(b.score, 1) }}>{b.score}</span>
                    </button>
                  );
                })}
              </Card>
            )}
          </Section>

          {/* 공지 */}
          <Section className="pt-6 md:pl-0">
            <SectionTitle
              action={<button onClick={onOpenMore} className="press text-[12.5px] font-bold flex items-center" style={{ color: ADMIN_COLOR }}>관리 <ChevronRight size={14} /></button>}
            >
              최근 공지
            </SectionTitle>
            {announcements.length === 0 ? (
              <Card className="animate-fade-up"><p className="text-[13px] text-ink-3 text-center py-2">게시된 공지가 없습니다</p></Card>
            ) : (
              <div className="space-y-2">
                {announcements.slice(0, 3).map((a, i) => (
                  <Card key={a.id} className="animate-fade-up" style={{ animationDelay: `${200 + i * 40}ms` }}>
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: a.authorRole === 'dev' ? '#f3e8ff' : '#e8f7ee', color: a.authorRole === 'dev' ? '#7c3aed' : ADMIN_COLOR }}>
                        <Megaphone size={16} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[14px] font-bold text-ink truncate">{a.title}</span>
                        <span className="block text-xs text-ink-3 mt-0.5 line-clamp-2 leading-relaxed">{a.content}</span>
                        <span className="block text-[11px] text-ink-4 mt-1.5">{a.author} · {new Date(a.postedAt).toLocaleDateString('ko-KR')}</span>
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Section>
        </div>
      </div>

      {kpi.urgent > 0 && (
        <Section className="pt-6">
          <button onClick={() => onKpi('urgent')} className="press w-full rounded-xl2 p-4 flex items-center gap-3 text-left text-white shadow-float animate-fade-up" style={{ background: 'linear-gradient(135deg,#dc2626,#9f1239)' }}>
            <span className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0"><Flame size={20} /></span>
            <span className="flex-1">
              <span className="block text-[14.5px] font-extrabold">긴급 신고 {kpi.urgent}건이 처리 대기 중</span>
              <span className="block text-xs text-white/80 mt-0.5">48시간 내 '처리중' 전환을 권장합니다</span>
            </span>
            <ChevronRight size={18} />
          </button>
        </Section>
      )}
    </div>
  );
}
