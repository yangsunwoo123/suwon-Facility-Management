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

/* 모든 버튼은 필(pill), 단색. sm도 40px로 터치 타깃 확보 */
const SIZES: Record<Size, string> = {
  sm: 'h-10 px-4 text-[13px] gap-1.5',
  md: 'h-12 px-5 text-[14.5px] gap-2',
  lg: 'h-14 px-6 text-[15.5px] gap-2',
};

const VARIANTS: Record<Variant, string> = {
  primary: 'text-white',
  secondary: 'bg-surface-3 text-ink hover:bg-line',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-3',
  outline: 'bg-white border border-line-strong text-ink hover:bg-surface-2',
  danger: 'bg-danger text-white',
  ai: 'ai-gradient text-white',
  /* 역할 색 등 어두운 단색 면 위 */
  light: 'bg-white text-ink hover:bg-surface-2',
  glass: 'bg-white/15 text-white hover:bg-white/25',
};

export default function Button({
  variant = 'primary', size = 'md', loading, full, icon, color, className = '', children, disabled, style, ...rest
}: Props) {
  const accent = color ?? '#1a56db';
  const bg = variant === 'primary' ? { background: accent } : {};
  return (
    <button
      disabled={disabled || loading}
      className={`press step inline-flex items-center justify-center font-bold whitespace-nowrap select-none rounded-full
        disabled:opacity-50 disabled:pointer-events-none transition-colors
        ${SIZES[size]} ${VARIANTS[variant]} ${full ? 'w-full' : ''} ${className}`}
      style={{ ...bg, ...style }}
      data-navy={variant === 'primary' && accent === '#003670' ? '' : undefined}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}
