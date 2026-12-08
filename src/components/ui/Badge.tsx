import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { STATUS_CONFIG, PRIORITY_COLORS } from '../../data/campus';
import type { IssueStatus, MidApprovalStatus, Priority } from '../../data/types';

interface BadgeProps {
  children: ReactNode;
  color?: string;
  bg?: string;
  size?: 'xs' | 'sm';
  icon?: ReactNode;
  className?: string;
  dot?: boolean;
}

export default function Badge({ children, color = '#334155', bg = '#eef2f8', size = 'sm', icon, className = '', dot }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-bold rounded-full whitespace-nowrap
        ${size === 'xs' ? 'text-[10.5px] px-1.5 py-[2px]' : 'text-[11.5px] px-2 py-[3px]'} ${className}`}
      style={{ color, background: bg }}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />}
      {icon}
      {children}
    </span>
  );
}

export function StatusBadge({ status, size }: { status: IssueStatus; size?: 'xs' | 'sm' }) {
  const c = STATUS_CONFIG[status];
  return <Badge color={c.color} bg={c.bg} size={size} dot>{c.label}</Badge>;
}

const PRIORITY_LABEL: Record<Priority, string> = { high: '긴급', medium: '보통', low: '낮음' };
export function PriorityBadge({ priority, size }: { priority: Priority; size?: 'xs' | 'sm' }) {
  const color = PRIORITY_COLORS[priority];
  return <Badge color={color} bg={color + '18'} size={size}>{PRIORITY_LABEL[priority]}</Badge>;
}

const MID_CFG: Record<MidApprovalStatus, { color: string; bg: string }> = {
  '검토중': { color: '#7c3aed', bg: '#f3e8ff' },
  '1차승인': { color: '#0f9d58', bg: '#dcfce7' },
  '반려': { color: '#dc2626', bg: '#fee2e2' },
};
export function MidStatusBadge({ status, size }: { status: MidApprovalStatus; size?: 'xs' | 'sm' }) {
  const c = MID_CFG[status];
  return <Badge color={c.color} bg={c.bg} size={size}>{status}</Badge>;
}

/** AI가 작성/분석한 항목 표시 */
export function AiBadge({ label = 'AI 분석', size = 'xs' }: { label?: string; size?: 'xs' | 'sm' }) {
  return (
    <span className={`inline-flex items-center gap-1 font-extrabold rounded-full text-white ai-gradient
      ${size === 'xs' ? 'text-[10px] px-1.5 py-[2px]' : 'text-[11.5px] px-2 py-[3px]'}`}>
      <Sparkles size={size === 'xs' ? 10 : 12} />{label}
    </span>
  );
}
