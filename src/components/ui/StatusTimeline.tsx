import { Check } from 'lucide-react';
import type { IssueReport } from '../../data/types';

/** 신고 진행 단계: 접수 → 1차승인 → 처리중 → 완료 (반려/보류는 별도 표기) */
export default function StatusTimeline({ report, color = '#1a56db' }: { report: IssueReport; color?: string }) {
  const rejected = report.midStatus === '반려';
  const steps = [
    { label: '접수', done: true, time: report.reportedAt },
    { label: report.department === 'general' ? '부서 접수' : '1차 승인', done: report.midStatus === '1차승인' || report.status !== '접수됨', time: report.midApprovedAt },
    { label: '처리중', done: report.status === '처리중' || report.status === '완료', time: report.status !== '접수됨' ? report.updatedAt : undefined },
    { label: '완료', done: report.status === '완료', time: report.resolvedAt ?? (report.status === '완료' ? report.updatedAt : undefined) },
  ];
  const current = rejected ? 1 : steps.findIndex(s => !s.done);
  const fmt = (iso?: string) => iso ? new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '';

  return (
    <div className="flex items-start">
      {steps.map((s, i) => {
        const isCur = i === current;
        const bad = rejected && i === 1;
        const c = bad ? '#dc2626' : s.done ? color : '#cbd5e1';
        return (
          <div key={s.label} className="flex-1 flex flex-col items-center relative">
            {i > 0 && (
              <span className="absolute top-[11px] right-1/2 w-full h-[2px]" style={{ background: s.done || bad ? c : '#e6eaf2' }} />
            )}
            <span
              className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white ${isCur && !bad ? 'animate-pulse' : ''}`}
              style={{ background: s.done || bad ? c : '#fff', border: s.done || bad ? 'none' : `2px solid ${isCur ? color : '#cbd5e1'}` }}
            >
              {(s.done || bad) && <Check size={13} color="#fff" strokeWidth={3} />}
            </span>
            <span className="mt-1.5 text-[11px] font-bold" style={{ color: s.done || bad ? (bad ? '#dc2626' : '#0f172a') : isCur ? color : '#94a3b8' }}>
              {bad ? '반려' : s.label}
            </span>
            {s.time && (s.done || bad) && <span className="text-[10px] text-ink-4">{fmt(s.time)}</span>}
          </div>
        );
      })}
    </div>
  );
}
