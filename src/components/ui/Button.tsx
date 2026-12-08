import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ai' | 'outline' | 'light' | 'glass';
type Size = 'sm' | 'md' | 'lg';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  full?: boolean;
  icon?: ReactNode;
  /** variant=primary 일 때 포인트 색 (역할별 컬러 주입용) */
  color?: string;
}

/* 2026 리디자인: 모든 버튼은 필(pill). sm도 40px로 터치 타깃 확보 */
const SIZES: Record<Size, string> = {
  sm: 'h-10 px-4 text-[13px] gap-1.5',
  md: 'h-12 px-5 text-[14.5px] gap-2',
  lg: 'h-14 px-6 text-[15.5px] gap-2',
};

const VARIANTS: Record<Variant, string> = {
  primary: 'text-white sheen',
  secondary: 'bg-surface-3 text-ink hover:bg-line',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-3',
  outline: 'bg-white/80 border border-line-strong/70 text-ink hover:bg-white hover:border-line-strong',
  danger: 'bg-danger text-white sheen shadow-[0_8px_20px_-8px_rgba(220,38,38,.55)]',
  ai: 'ai-gradient text-white sheen shadow-[0_10px_24px_-10px_rgba(109,40,217,.65)]',
  /* 다크(오로라) 캔버스 전용 */
  light: 'bg-white text-ink sheen hover:bg-brand-50 shadow-[0_14px_34px_-14px_rgba(255,255,255,.55)]',
  glass: 'glass-ink text-white hover:bg-white/15',
};

export default function Button({
  variant = 'primary', size = 'md', loading, full, icon, color, className = '', children, disabled, style, ...rest
}: Props) {
  const accent = color ?? '#1a56db';
  const bg = variant === 'primary' ? { background: accent, boxShadow: `0 10px 24px -10px ${accent}aa` } : {};
  return (
    <button
      disabled={disabled || loading}
      className={`press inline-flex items-center justify-center font-bold whitespace-nowrap select-none rounded-full
        disabled:opacity-50 disabled:pointer-events-none transition-colors
        ${SIZES[size]} ${VARIANTS[variant]} ${full ? 'w-full' : ''} ${className}`}
      style={{ ...bg, ...style }}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}
