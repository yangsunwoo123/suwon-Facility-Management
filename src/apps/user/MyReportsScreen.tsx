import { useMemo, useState } from 'react';
import { Camera, FileText } from 'lucide-react';
import { Button, EmptyState, Segmented, TopBar } from '../../components/ui';
import type { IssueReport } from '../../data/types';
import { ReportCard } from './components';
import { isActiveReport } from './utils';

type Tab = 'active' | 'done';

export default function MyReportsScreen({ reports, changedIds, onOpen, onAiReport }: {
  reports: IssueReport[]; changedIds: Set<string>; onOpen: (r: IssueReport) => void; onAiReport: () => void;
}) {
  const [tab, setTab] = useState<Tab>('active');
  const sorted = useMemo(() => [...reports].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)), [reports]);
  const active = sorted.filter(isActiveReport);
  const done = sorted.filter(r => !isActiveReport(r));
  const list = tab === 'active' ? active : done;

  return (
    <div className="app-container pb-28 min-h-screen">
      <TopBar large title="내 신고" subtitle={`총 ${reports.length}건`} />
      <div className="px-4 pt-3">
        <Segmented<Tab>
          options={[{ id: 'active', label: '진행중', count: active.length }, { id: 'done', label: '완료', count: done.length }]}
          value={tab}
          onChange={setTab}
          color="#1a56db"
        />
      </div>
      <div className="px-4 pt-4 space-y-2.5">
        {list.length === 0 ? (
          <EmptyState
            icon={<FileText size={28} />}
            title={tab === 'active' ? '진행 중인 신고가 없어요' : '완료된 신고가 없어요'}
            desc={tab === 'active' ? '시설 문제를 발견하면 사진 한 장으로 바로 신고할 수 있어요' : '처리가 끝난 신고가 여기에 모여요'}
            action={tab === 'active' ? <Button variant="ai" icon={<Camera size={16} />} onClick={onAiReport}>사진으로 신고</Button> : undefined}
          />
        ) : (
          list.map((r, i) => (
            <ReportCard key={r.id} report={r} highlight={changedIds.has(r.id)} onClick={() => onOpen(r)} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} />
          ))
        )}
      </div>
    </div>
  );
}
