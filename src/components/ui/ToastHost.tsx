import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import { onToast, type ToastPayload } from '../../lib/notify';

const TONE = {
  info:    { icon: <Info size={18} />,          color: '#93c5fd' },
  success: { icon: <CheckCircle2 size={18} />,  color: '#86efac' },
  warning: { icon: <AlertTriangle size={18} />, color: '#fcd34d' },
  danger:  { icon: <Bell size={18} />,          color: '#fca5a5' },
  ai:      { icon: <Sparkles size={18} />,      color: '#c4b5fd' },
};

/** 앱 루트에 한 번만 마운트. notify()/toast() 호출을 화면 상단 글래스 토스트로 그린다 */
export default function ToastHost() {
  const [items, setItems] = useState<ToastPayload[]>([]);

  useEffect(() => onToast(p => {
    setItems(prev => [...prev.filter(x => x.id !== p.id), p].slice(-3));
    window.setTimeout(() => setItems(prev => prev.filter(x => x.id !== p.id)), p.duration ?? 3500);
  }), []);

  if (!items.length) return null;
  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-[366px] flex flex-col gap-2 pointer-events-none" style={{ marginTop: 'var(--safe-top)' }}>
      {items.map(t => {
        const tone = TONE[t.tone ?? 'info'];
        return (
          <div key={t.id} role="status" className="pointer-events-auto animate-pop flex items-start gap-3 glass-dark text-white rounded-[20px] px-4 py-3 shadow-float">
            <span className="mt-0.5 shrink-0" style={{ color: tone.color }}>{tone.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[13.5px] font-bold leading-snug">{t.title}</p>
              {t.body && <p className="text-xs text-white/75 leading-snug mt-0.5 line-clamp-2">{t.body}</p>}
            </div>
            <button aria-label="닫기" onClick={() => setItems(prev => prev.filter(x => x.id !== t.id))} className="shrink-0 text-white/60 hover:text-white -mr-1 p-1 rounded-full"><X size={16} /></button>
          </div>
        );
      })}
    </div>
  );
}
