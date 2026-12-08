import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** 하단 고정 액션 영역 */
  footer?: ReactNode;
  /** 바깥 클릭·ESC로 닫기 허용 (기본 true) */
  dismissible?: boolean;
}

/** 바텀 시트 — 모바일 프레임 폭에 맞춰 중앙 정렬, 32px 라운드 + 블러 배경 */
export default function Sheet({ open, onClose, title, children, footer, dismissible = true }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && dismissible) onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/35 backdrop-blur-[3px] animate-fade-in" onClick={dismissible ? onClose : undefined} />
      <div className="relative w-full max-w-[390px] bg-white rounded-t-[32px] shadow-float animate-slide-up max-h-[88dvh] flex flex-col">
        <div className="pt-3 pb-1 flex justify-center"><span className="w-10 h-1.5 rounded-full bg-line-strong/80" /></div>
        {(title || dismissible) && (
          <div className="flex items-center justify-between px-5 pb-2 pt-1">
            <h2 className="display text-[19px] font-extrabold text-ink">{title}</h2>
            {dismissible && (
              <button onClick={onClose} aria-label="닫기" className="press w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-ink-3 bg-surface-3/80 hover:bg-surface-3">
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className="px-5 pb-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-5 pt-3 pb-1 border-t border-line/70 safe-bottom bg-white">{footer}</div>}
      </div>
    </div>
  );
}
