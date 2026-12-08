import type { ReactNode } from 'react';

export interface NavItem<T extends string = string> {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: number;
  /** 가운데 강조 액션 (예: 사진 신고) */
  accent?: boolean;
}

interface Props<T extends string> {
  items: NavItem<T>[];
  active: T;
  onChange: (id: T) => void;
  color?: string;
}

/** 하단 플로팅 독 — 어두운 Liquid Glass 알약 바(iOS 26 식 "콘텐츠 위에 떠 있는 기능 층").
 *  활성 탭은 역할 색으로 꽉 채운 알약 + 흰 아이콘(Material 3 Expressive 식 고강조), accent 아이템은 그라데이션 원형 버튼 */
export default function BottomNav<T extends string>({ items, active, onChange, color = '#1a56db' }: Props<T>) {
  return (
    <nav
      className="fixed left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[366px] z-40"
      style={{ bottom: 'calc(var(--safe-bottom) + 10px)' }}
      aria-label="주요 메뉴"
    >
      <div
        className="glass-dock rounded-[30px] grid h-[68px] px-1.5"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}
      >
        {items.map(it => {
          const isActive = it.id === active;
          if (it.accent) {
            return (
              <button key={it.id} onClick={() => onChange(it.id)} aria-label={it.label} className="relative flex flex-col items-center justify-end pb-1.5">
                <span
                  className="press sheen absolute -top-7 w-[60px] h-[60px] rounded-full flex items-center justify-center text-white border-[3px] border-[#0c1120]"
                  style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)`, boxShadow: `0 14px 32px -8px ${color}cc, 0 0 0 1px rgba(255,255,255,.12)` }}
                >
                  <span className="absolute inset-0 rounded-full animate-pulse-ring" style={{ background: color, opacity: .3 }} />
                  <span className="relative">{it.icon}</span>
                </span>
                <span className="text-[10.5px] font-extrabold mt-8 text-white">{it.label}</span>
              </button>
            );
          }
          return (
            <button
              key={it.id}
              onClick={() => onChange(it.id)}
              aria-current={isActive ? 'page' : undefined}
              className="press relative flex flex-col items-center justify-center gap-0.5 py-1.5"
              style={{ color: isActive ? '#fff' : 'rgba(255,255,255,.55)' }}
            >
              <span
                className="relative w-12 h-7 rounded-full flex items-center justify-center transition-all duration-300"
                style={isActive ? { background: color, boxShadow: `0 8px 18px -6px ${color}` } : undefined}
              >
                {it.icon}
                {it.badge ? (
                  <span className="absolute -top-1 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#0c1120]">
                    {it.badge > 9 ? '9+' : it.badge}
                  </span>
                ) : null}
              </span>
              <span className={`text-[10.5px] ${isActive ? 'font-extrabold' : 'font-semibold'}`}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
