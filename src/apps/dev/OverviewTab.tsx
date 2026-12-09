import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bell, CalendarDays, Cloud, Cpu, FileWarning, Inbox, Megaphone, MonitorSmartphone } from 'lucide-react';
import { Button, Card, SectionTitle, StatTile } from '../../components/ui';
import { aiMode, aiModelName, aiProxyUrl } from '../../ai';
import {
  getSyncState, isCloudEnabled, loadAnnouncements, loadReports, loadSportsApplications, onSyncStateChange,
} from '../../data/store';
import { notifyPermission, requestNotifyPermission, toast } from '../../lib/notify';
import { DEV, useStoreTick } from './useStoreTick';

type Tone = 'ok' | 'warn' | 'off';
const TONE: Record<Tone, string> = { ok: '#16a34a', warn: '#d97706', off: '#94a3b8' };

function SystemCard({ icon, title, status, tone, detail, action }: {
  icon: ReactNode; title: string; status: string; tone: Tone; detail: string; action?: ReactNode;
}) {
  return (
    <Card className="flex items-start gap-3">
      <span className="w-10 h-10 rounded-xl bg-surface-3 text-ink-2 flex items-center justify-center shrink-0">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h4 className="text-[14.5px] font-extrabold text-ink">{title}</h4>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[12px] font-bold whitespace-nowrap" style={{ color: TONE[tone] }}>
            <span className="relative flex w-2 h-2">
              {tone === 'ok' && <span className="absolute inset-0 rounded-full animate-pulse-ring" style={{ background: TONE[tone] }} />}
              <span className="relative w-2 h-2 rounded-full" style={{ background: TONE[tone] }} />
            </span>
            {status}
          </span>
        </div>
        <p className="mt-1 text-[12.5px] text-ink-3 leading-relaxed break-words">{detail}</p>
        {action && <div className="mt-2.5">{action}</div>}
      </div>
    </Card>
  );
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

export default function OverviewTab() {
  const tick = useStoreTick();
  const [sync, setSync] = useState(getSyncState());
  const [perm, setPerm] = useState(notifyPermission());
  const [asking, setAsking] = useState(false);
  useEffect(() => onSyncStateChange(setSync), []);

  const stats = useMemo(() => {
    const reports = loadReports();
    return {
      reports: reports.length,
      open: reports.filter(r => r.status !== '완료').length,
      notices: loadAnnouncements().length,
      rentals: loadSportsApplications().length,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  const mode = aiMode();
  const ai = {
    edge:   { status: '서버 프록시', tone: 'ok' as Tone, detail: `${aiProxyUrl()} 경유(키는 서버에만) · 모델 ${aiModelName()}` },
    direct: { status: '브라우저 직접 호출', tone: 'warn' as Tone, detail: `VITE_GEMINI_API_KEY 사용(데모 전용) · 모델 ${aiModelName()}` },
    off:    { status: '미연결', tone: 'off' as Tone, detail: '프록시에 키가 없음 · 사진 분석은 규칙 기반 추정(offline-heuristic)으로 동작' },
  }[mode];

  const syncCfg = {
    local:      { status: '기기 저장', tone: 'off' as Tone },
    connecting: { status: '연결 중', tone: 'warn' as Tone },
    live:       { status: '실시간', tone: 'ok' as Tone },
    error:      { status: '오류', tone: 'warn' as Tone },
  }[sync];

  const permCfg = {
    granted:     { status: '허용됨', tone: 'ok' as Tone, detail: '처리 상태 변경 시 OS 알림으로 전달됩니다.' },
    denied:      { status: '차단됨', tone: 'warn' as Tone, detail: '브라우저 사이트 설정에서 알림을 다시 허용해야 합니다.' },
    default:     { status: '미요청', tone: 'off' as Tone, detail: '권한을 요청하면 PWA 알림을 받을 수 있습니다.' },
    unsupported: { status: '미지원', tone: 'off' as Tone, detail: '이 브라우저는 Notification API를 지원하지 않습니다.' },
  }[perm];

  const askPermission = async () => {
    setAsking(true);
    const ok = await requestNotifyPermission();
    setPerm(notifyPermission());
    setAsking(false);
    toast({ title: ok ? '알림 권한 허용됨' : '알림 권한이 허용되지 않았어요', tone: ok ? 'success' : 'warning' });
  };

  const standalone = isStandalone();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="신고 수" value={stats.reports} color={DEV} icon={<Inbox size={15} />} />
        <StatTile label="미해결" value={stats.open} color="#d97706" icon={<FileWarning size={15} />} sub="완료 제외" />
        <StatTile label="공지" value={stats.notices} color="#1a56db" icon={<Megaphone size={15} />} />
        <StatTile label="대관 신청" value={stats.rentals} color="#0f9d58" icon={<CalendarDays size={15} />} />
      </div>

      <section>
        <SectionTitle>시스템 상태</SectionTitle>
        <div className="space-y-3">
          <SystemCard icon={<Cpu size={18} />} title="AI 연결" status={ai.status} tone={ai.tone} detail={ai.detail} />
          <SystemCard
            icon={<Cloud size={18} />} title="데이터 동기화" status={syncCfg.status} tone={syncCfg.tone}
            detail={isCloudEnabled()
              ? 'Supabase 환경변수 설정됨 · documents 테이블 Realtime 구독'
              : 'Supabase 환경변수 없음 · 이 기기의 localStorage 에만 저장됩니다'}
          />
          <SystemCard
            icon={<Bell size={18} />} title="알림 권한" status={permCfg.status} tone={permCfg.tone} detail={permCfg.detail}
            action={perm === 'default' && (
              <Button size="sm" variant="outline" loading={asking} onClick={() => void askPermission()}>권한 요청</Button>
            )}
          />
          <SystemCard
            icon={<MonitorSmartphone size={18} />} title="PWA" status={standalone ? '설치됨' : '브라우저'} tone={standalone ? 'ok' : 'off'}
            detail={standalone
              ? '홈 화면 앱(standalone)으로 실행 중입니다.'
              : `브라우저 탭에서 실행 중 · 서비스 워커 ${'serviceWorker' in navigator ? '지원' : '미지원'}`}
          />
        </div>
      </section>
    </div>
  );
}
