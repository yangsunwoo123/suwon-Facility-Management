import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Inbox } from 'lucide-react';

// ── Skeleton ─────────────────────────────────────────────────────
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} aria-hidden />;
}

// ── EmptyState ───────────────────────────────────────────────────
export function EmptyState({ icon, title, desc, action, className = '' }: {
  icon?: ReactNode; title: string; desc?: string; action?: ReactNode; className?: string;
}) {
  return (
    <div className={`flex flex-col items-center text-center py-12 px-6 ${className}`}>
      <div className="w-[68px] h-[68px] rounded-[22px] bg-gradient-to-br from-surface-2 to-surface-3 text-ink-4 flex items-center justify-center mb-4 shadow-inset">
        {icon ?? <Inbox size={28} />}
      </div>
      <p className="text-[15.5px] font-extrabold text-ink tracking-tight">{title}</p>
      {desc && <p className="text-[13px] text-ink-3 mt-1.5 leading-relaxed max-w-[260px]">{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ── Field / Input / Textarea ─────────────────────────────────────
export function Field({ label, hint, required, right, children, error }: {
  label: string; hint?: string; required?: boolean; right?: ReactNode; children: ReactNode; error?: string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between mb-1.5 px-1">
        <span className="text-[12.5px] font-bold text-ink-2">
          {label}{required && <span className="text-danger ml-0.5">*</span>}
        </span>
        {right}
      </span>
      {children}
      {error ? <span className="block mt-1 px-1 text-xs text-danger font-semibold">{error}</span>
        : hint ? <span className="block mt-1 px-1 text-xs text-ink-4">{hint}</span> : null}
    </label>
  );
}

/** 채움형(tonal) 입력: 기본은 회색 바탕·테두리 없음, 포커스 시 흰 바탕 + 브랜드 링 */
const inputBase = 'w-full bg-surface-3/80 border border-transparent rounded-2xl px-4 text-[15px] text-ink placeholder:text-ink-4 transition focus:bg-white focus:border-brand-500 focus:shadow-ring focus:outline-none disabled:bg-surface-2 disabled:text-ink-3';

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputBase} h-12 ${className}`} {...rest} />;
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputBase} py-3 min-h-[96px] resize-none leading-relaxed ${className}`} {...rest} />;
}

// ── Segmented control ────────────────────────────────────────────
export function Segmented<T extends string>({ options, value, onChange, color = '#0f172a', className = '' }: {
  options: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; color?: string; className?: string;
}) {
  return (
    <div className={`flex gap-1 p-1 bg-surface-3/80 rounded-full ${className}`} role="tablist">
      {options.map(o => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.id)}
            className={`press flex-1 h-10 rounded-full text-[13px] font-bold flex items-center justify-center gap-1 transition ${on ? 'bg-white shadow-card text-ink' : 'text-ink-3 hover:text-ink-2'}`}
            style={on ? { color } : undefined}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`text-[10.5px] min-w-[18px] h-[18px] px-1.5 rounded-full flex items-center justify-center ${on ? 'text-white' : 'bg-white text-ink-3'}`} style={on ? { background: color } : undefined}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Chip (가로 스크롤 필터) ──────────────────────────────────────
export function Chip({ active, onClick, children, color = '#1a56db', icon }: {
  active?: boolean; onClick?: () => void; children: ReactNode; color?: string; icon?: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`press shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[12.5px] font-bold transition
        ${active ? 'text-white shadow-card' : 'bg-white text-ink-2 border border-line/80 hover:bg-surface-2'}`}
      style={active ? { background: color, boxShadow: `0 8px 18px -8px ${color}aa` } : undefined}
    >
      {icon}{children}
    </button>
  );
}

// ── StatTile ─────────────────────────────────────────────────────
export function StatTile({ label, value, sub, color = '#0f172a', icon, onClick, active }: {
  label: string; value: ReactNode; sub?: string; color?: string; icon?: ReactNode; onClick?: () => void; active?: boolean;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={`text-left bg-white rounded-xl2 p-4 shadow-card min-w-0 border transition ${onClick ? 'press hover:-translate-y-0.5 hover:shadow-float' : ''} ${active ? 'border-transparent' : 'border-line/60'}`}
      style={active ? { boxShadow: `0 0 0 2px ${color}, 0 12px 28px -14px ${color}66` } : undefined}
    >
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ink-3">{label}</span>
        {icon && <span className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: color + '14', color }}>{icon}</span>}
      </div>
      <div className="mt-2 display text-[28px] font-extrabold leading-none" style={{ color }}>{value}</div>
      {sub && <div className="mt-1.5 text-[11px] text-ink-4 font-semibold">{sub}</div>}
    </Tag>
  );
}

// ── ListRow ──────────────────────────────────────────────────────
export function ListRow({ leading, title, desc, trailing, onClick, className = '' }: {
  leading?: ReactNode; title: ReactNode; desc?: ReactNode; trailing?: ReactNode; onClick?: () => void; className?: string;
}) {
  return (
    <button onClick={onClick} className={`press w-full flex items-center gap-3 px-4 py-3.5 text-left bg-white hover:bg-surface-2 transition-colors ${className}`}>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-bold text-ink truncate">{title}</span>
        {desc && <span className="block text-xs text-ink-3 mt-0.5 truncate">{desc}</span>}
      </span>
      {trailing && <span className="shrink-0">{trailing}</span>}
    </button>
  );
}

// ── Divider ──────────────────────────────────────────────────────
export function Divider({ className = '' }: { className?: string }) {
  return <hr className={`border-0 border-t border-line/80 ${className}`} />;
}
