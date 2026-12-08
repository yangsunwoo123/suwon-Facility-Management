import { useEffect, useState } from 'react';
import { Cloud, CloudOff, Loader2, Smartphone } from 'lucide-react';
import { getSyncState, onSyncStateChange } from '../../data/store';

/** 우상단에 두는 연결 상태 표시. local=기기 저장, live=Supabase 실시간 */
export default function SyncDot({ inverted }: { inverted?: boolean }) {
  const [state, setState] = useState(getSyncState());
  useEffect(() => onSyncStateChange(setState), []);

  const cfg = {
    local:      { icon: <Smartphone size={13} />, label: '기기 저장', color: inverted ? 'rgba(255,255,255,.8)' : '#64748b' },
    connecting: { icon: <Loader2 size={13} className="animate-spin" />, label: '연결 중', color: inverted ? 'rgba(255,255,255,.8)' : '#64748b' },
    live:       { icon: <Cloud size={13} />, label: '실시간', color: '#16a34a' },
    error:      { icon: <CloudOff size={13} />, label: '오프라인', color: '#d97706' },
  }[state];

  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 h-6 rounded-full"
      style={{ color: cfg.color, background: inverted ? 'rgba(255,255,255,.14)' : '#f1f5f9' }}
      title={state === 'live' ? 'Supabase 실시간 동기화 중' : '이 기기의 브라우저에만 저장됩니다'}
    >
      {cfg.icon}{cfg.label}
    </span>
  );
}
