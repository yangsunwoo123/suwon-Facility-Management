import type { HTMLAttributes, ReactNode } from 'react';

interface Props extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  interactive?: boolean;
  children: ReactNode;
}

/** 기본 카드: 흰 배경 + 24px 라운드 + 겹그림자(보더는 거의 보이지 않게). interactive 시 눌림·떠오름 효과 */
export default function Card({ padded = true, interactive, className = '', children, ...rest }: Props) {
  return (
    <div
      className={`bg-white border border-line/60 rounded-xl2 shadow-card ${padded ? 'p-4' : ''} ${interactive ? 'press cursor-pointer hover:shadow-float hover:-translate-y-0.5 transition' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, action, className = '' }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`flex items-center justify-between px-1 mb-3 ${className}`}>
      <h3 className="text-[16px] font-extrabold text-ink tracking-[-0.02em]">{children}</h3>
      {action}
    </div>
  );
}
