import { useMemo, useState } from 'react';
import { CalendarDays, Clock, Users } from 'lucide-react';
import { Badge, Card, Chip, EmptyState, SectionTitle } from '../../components/ui';
import { loadSportsApplications, type Collection } from '../../data/store';
import type { SportsAppStatus } from '../../data/types';
import { DEV, useStoreTick } from './useStoreTick';

const KEYS: Collection[] = ['sports_apps'];

const STATUS: Record<SportsAppStatus, { color: string; bg: string }> = {
  '대기':     { color: '#d97706', bg: '#fef3c7' },
  '승인':     { color: '#0f9d58', bg: '#dcfce7' },
  '반려':     { color: '#dc2626', bg: '#fee2e2' },
  '반납대기': { color: '#7c3aed', bg: '#f3e8ff' },
  '반납완료': { color: '#64748b', bg: '#eef2f8' },
};
const ORDER: SportsAppStatus[] = ['대기', '승인', '반납대기', '반납완료', '반려'];

export default function RentalsTab() {
  const tick = useStoreTick(KEYS);
  const [filter, setFilter] = useState<SportsAppStatus | 'ALL'>('ALL');

  const all = useMemo(
    () => [...loadSportsApplications()].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick],
  );
  const list = filter === 'ALL' ? all : all.filter(a => a.status === filter);
  const count = (s: SportsAppStatus) => all.filter(a => a.status === s).length;

  return (
    <div className="space-y-4">
      <SectionTitle action={<span className="text-[12px] font-bold text-ink-3">읽기 전용 · {all.length}건</span>}>체육시설 대관 신청</SectionTitle>

      <div className="flex flex-wrap gap-1.5 pb-1">
        <Chip active={filter === 'ALL'} onClick={() => setFilter('ALL')} color={DEV}>전체 {all.length}</Chip>
        {ORDER.map(s => (
          <Chip key={s} active={filter === s} onClick={() => setFilter(s)} color={STATUS[s].color}>{s} {count(s)}</Chip>
        ))}
      </div>

      {list.length === 0 ? (
        <Card padded={false}><EmptyState icon={<CalendarDays size={26} />} title="해당 상태의 신청이 없어요" /></Card>
      ) : (
        <ul className="space-y-2.5">
          {list.map(a => {
            const st = STATUS[a.status];
            return (
              <li key={a.id}>
                <Card className="animate-fade-up">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-extrabold text-ink-4">{a.facilityName}</p>
                      <h4 className="mt-0.5 text-[15px] font-extrabold text-ink truncate">{a.teamName} · {a.eventName}</h4>
                    </div>
                    <Badge color={st.color} bg={st.bg} dot>{a.status}</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
                    <div className="flex items-center gap-1.5 text-ink-2"><CalendarDays size={13} className="text-ink-4" /><dd className="font-bold">{a.rentalDate}</dd></div>
                    <div className="flex items-center gap-1.5 text-ink-2"><Clock size={13} className="text-ink-4" /><dd className="font-bold">{a.rentalStartTime}–{a.rentalEndTime}</dd></div>
                    <div className="flex items-center gap-1.5 text-ink-2"><Users size={13} className="text-ink-4" /><dd className="font-bold">{a.participantCount}명</dd></div>
                    <div className="flex items-center gap-1.5 text-ink-3 min-w-0"><dt className="sr-only">신청자</dt><dd className="truncate">{a.applicantName} ({a.applicantId}) · {a.department}</dd></div>
                  </dl>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
