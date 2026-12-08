import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** 뷰포트에 들어올 때 한 번 fade-up 으로 등장. IntersectionObserver 미지원 시 즉시 표시 */
export default function Reveal({ children, delay = 0, className = '', as: Tag = 'div', style }: {
  children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li'; style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');
  // li/section 도 div 와 같은 props 를 받으므로 타입만 div 로 좁힌다
  const Comp = Tag as 'div';

  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setShown(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Comp
      ref={ref}
      className={`${shown ? 'animate-fade-up' : 'opacity-0'} ${className}`}
      style={{ ...style, animationDelay: `${delay}ms`, animationDuration: '.6s' }}
    >
      {children}
    </Comp>
  );
}
