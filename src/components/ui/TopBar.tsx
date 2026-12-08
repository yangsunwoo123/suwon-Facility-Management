import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  /** 큰 제목(홈 화면) */
  large?: boolean;
  /** 투명 배경 위에 흰 글자 (히어로 위) */
  inverted?: boolean;
  className?: string;
}

/** 상단 바 — sticky 글래스. 뒤로가기 터치 영역 44px 보장 */
export default function TopBar({ title, subtitle, onBack, right, large, inverted, className = '' }: Props) {
  return (
    <header
      className={`sticky top-0 z-30 ${inverted ? 'text-white' : 'glass text-ink'} ${className}`}
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <div className={`flex items-center gap-1 px-3 ${large ? 'h-[68px]' : 'h-14'}`}>
        {onBack && (
          <button
            onClick={onBack}
            aria-label="뒤로"
            className={`press -ml-1 w-11 h-11 rounded-full flex items-center justify-center ${inverted ? 'hover:bg-white/15' : 'bg-surface-3/70 hover:bg-surface-3 text-ink-2'}`}
          >
            <ChevronLeft size={22} />
          </button>
        )}
        <div className={`flex-1 min-w-0 ${onBack ? 'ml-1' : 'pl-1.5'}`}>
          <h1 className={`display font-extrabold truncate ${large ? 'text-[24px]' : 'text-[18px]'}`}>{title}</h1>
          {subtitle && <p className={`text-[12px] truncate font-medium ${inverted ? 'text-white/70' : 'text-ink-3'}`}>{subtitle}</p>}
        </div>
        {right && <div className="flex items-center gap-1 shrink-0">{right}</div>}
      </div>
    </header>
  );
}

export function IconButton({ children, onClick, label, badge, inverted, className = '' }: {
  children: ReactNode; onClick?: () => void; label: string; badge?: number | boolean; inverted?: boolean; className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`press relative w-11 h-11 rounded-full flex items-center justify-center transition ${inverted ? 'bg-white/10 hover:bg-white/20' : 'bg-white/70 hover:bg-white text-ink-2 shadow-card border border-line/60'} ${className}`}
    >
      {children}
      {badge ? (
        <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-danger text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
          {typeof badge === 'number' ? (badge > 9 ? '9+' : badge) : ''}
        </span>
      ) : null}
    </button>
  );
}
