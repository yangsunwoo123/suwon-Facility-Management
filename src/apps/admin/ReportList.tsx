import { useMemo, useState } from 'react';
import { Search, X, ArrowUpDown } from 'lucide-react';
import { Chip, Segmented, EmptyState, Input, Card } from '../../components/ui';
import { DEPARTMENTS, ZONES } from '../../data/campus';
import type { DepartmentId, IssueReport, IssueStatus, ZoneId } from '../../data/types';
import { ReportCard, Section } from './shared';
import { sortByUrgency, sortByNewest, isToday, withinDays } from './utils';
import { ADMIN_COLOR } from './accounts';
import type { KpiKey } from './Dashboard';

export type ListPreset = KpiKey | null;
export type StatusFilter = IssueStatus | 'all';

const PRESET_LABEL: Record<KpiKey, string> = { open: '미해결만', urgent: '긴급만', today: '오늘 신규', weekDone: '이번주 완료' };

export default function ReportList({
  reports, status, onStatus, preset, onPreset, showZone, showDept, onOpen,
}: {
  reports: IssueReport[];
  status: StatusFilter;
  onStatus: (s: StatusFilter) => void;
  preset: ListPreset;
  onPreset: (p: ListPreset) => void;
  showZone: boolean;
  showDept: boolean;
  onOpen: (r: IssueReport) => void;
}) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'urgent' | 'newest'>('urgent');
  const [zone, setZone] = useState<ZoneId | 'all'>('all');
  const [dept, setDept] = useState<DepartmentId | 'all'>('all');

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: reports.length, '접수됨': 0, '처리중': 0, '완료': 0, '보류': 0 };
    for (const r of reports) c[r.status]++;
    return c;
  }, [reports]);

  const list = useMemo(() => {
    let l = reports;
    if (preset === 'open') l = l.filter(r => r.status !== '완료');
    if (preset === 'urgent') l = l.filter(r => r.priority === 'high' && r.status !== '완료');
    if (preset === 'today') l = l.filter(r => isToday(r.reportedAt));
    if (preset === 'weekDone') l = l.filter(r => r.status === '완료' && withinDays(r.resolvedAt ?? r.updatedAt, 7));
    if (status !== 'all') l = l.filter(r => r.status === status);
    if (zone !== 'all') l = l.filter(r => r.zone === zone);
    if (dept !== 'all') l = l.filter(r => r.department === dept);
    if (q.trim()) {
      const k = q.trim().toLowerCase();
      l = l.filter(r => [r.title, r.description, r.buildingName, r.location, r.reportedBy, r.id].some(s => s?.toLowerCase().includes(k)));
    }
    return sort === 'urgent' ? sortByUrgency(l) : sortByNewest(l);
  }, [reports, preset, status, zone, dept, q, sort]);

  return (
    <div className="mx-auto max-w-[1100px] pb-10">
      <Section className="pt-4">
        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-4 pointer-events-none" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="제목·건물·위치·신고자 검색" className="pl-10 pr-10" aria-label="신고 검색" />
          {q && (
            <button onClick={() => setQ('')} aria-label="지우기" className="press absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-ink-4 hover:bg-surface-3"><X size={16} /></button>
          )}
        </div>
      </Section>

      <div className="pt-3 flex flex-wrap gap-1.5 px-4">
        {(['all', '접수됨', '처리중', '완료', '보류'] as StatusFilter[]).map(s => (
          <Chip key={s} active={status === s} onClick={() => onStatus(s)} color={ADMIN_COLOR}>
            {s === 'all' ? '전체' : s}
            <span className={`text-[11px] tabular-nums ${status === s ? 'text-white/80' : 'text-ink-4'}`}>{counts[s]}</span>
          </Chip>
        ))}
      </div>

      {(showZone || showDept) && (
        <div className="pt-2 flex flex-wrap gap-1.5 px-4">
          {showDept && (
            <>
              <Chip active={dept === 'all'} onClick={() => setDept('all')} color="#334155">모든 부서</Chip>
              {DEPARTMENTS.map(d => (
                <Chip key={d.id} active={dept === d.id} onClick={() => setDept(d.id)} color={d.color}>{d.icon} {d.name}</Chip>
              ))}
            </>
          )}
          {showZone && (
            <>
              {showDept && <span className="shrink-0 w-px bg-line my-1.5" />}
              <Chip active={zone === 'all'} onClick={() => setZone('all')} color="#334155">모든 구역</Chip>
              {ZONES.map(z => (
                <Chip key={z.id} active={zone === z.id} onClick={() => setZone(z.id)} color={z.color}>{z.id}구역</Chip>
              ))}
            </>
          )}
        </div>
      )}

      <Section className="pt-3 flex items-center gap-2">
        <Segmented
          className="flex-1 max-w-[260px]"
          color={ADMIN_COLOR}
          value={sort}
          onChange={setSort}
          options={[{ id: 'urgent', label: '긴급순' }, { id: 'newest', label: '최신순' }]}
        />
        {preset && (
          <button onClick={() => onPreset(null)} className="press inline-flex items-center gap-1 h-9 px-3 rounded-full text-[12.5px] font-bold text-white" style={{ background: ADMIN_COLOR }}>
            {PRESET_LABEL[preset]} <X size={13} />
          </button>
        )}
        <span className="ml-auto text-[12px] font-bold text-ink-4 tabular-nums inline-flex items-center gap-1"><ArrowUpDown size={12} />{list.length}건</span>
      </Section>

      <Section className="pt-3">
        {list.length === 0 ? (
          <Card><EmptyState title="해당 신고가 없습니다" desc="필터나 검색어를 바꿔보세요." /></Card>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {list.map((r, i) => (
              <ReportCard
                key={r.id}
                report={r}
                showZone={showZone}
                showDept={showDept}
                onClick={() => onOpen(r)}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
