import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, CalendarDays, Database, LogOut, Megaphone, SquareTerminal } from 'lucide-react';
import PortalLogin, { type DemoAccount } from '../components/PortalLogin';
import { IconButton, Segmented, SyncDot } from '../components/ui';
import { toast } from '../lib/notify';
import OverviewTab from './dev/OverviewTab';
import DataTab from './dev/DataTab';
import NoticesTab from './dev/NoticesTab';
import RentalsTab from './dev/RentalsTab';
import { DEV } from './dev/useStoreTick';

type Tab = 'overview' | 'data' | 'notices' | 'rentals';

const DEMO: DemoAccount[] = [
  { id: 'dev', pw: '1234', label: '시스템 콘솔' },
  { id: 'developer', pw: '1234', label: '시스템 콘솔 (별칭)' },
];

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: '현황' },
  { id: 'data', label: '데이터' },
  { id: 'notices', label: '공지' },
  { id: 'rentals', label: '대관' },
];

const TAB_ICON = { overview: Activity, data: Database, notices: Megaphone, rentals: CalendarDays };

export default function DevApp() {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');

  const login = (id: string, pw: string) => {
    const ok = (id === 'dev' || id === 'developer') && pw === '1234';
    if (ok) setAuthed(true);
    return ok;
  };

  const logout = () => {
    try { localStorage.removeItem('portal_autologin_dev'); } catch { /* ignore */ }
    setAuthed(false);
    toast({ title: '로그아웃했어요', tone: 'info', duration: 1800 });
  };

  if (!authed) {
    return (
      <div className="app-container">
        <PortalLogin appType="dev" onLogin={login} demoAccounts={DEMO} onLogoTap={() => navigate('/')} />
      </div>
    );
  }

  const Icon = TAB_ICON[tab];

  return (
    <div className="app-container flex flex-col">
      <header className="sticky top-0 z-30 text-white" style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', paddingTop: 'var(--safe-top)' }}>
        <div className="flex items-center gap-3 px-4 h-14">
          <span className="w-10 h-10 rounded-[14px] bg-white/10 ring-1 ring-white/15 flex items-center justify-center shrink-0"><SquareTerminal size={18} /></span>
          <div className="flex-1 min-w-0 leading-tight">
            <h1 className="text-[16px] font-extrabold tracking-tight truncate">시스템 콘솔</h1>
            <p className="text-[11px] text-white/60 font-semibold">수원대학교 시설관리 · 2학기</p>
          </div>
          <SyncDot inverted />
          <IconButton label="로그아웃" onClick={logout} inverted><LogOut size={19} /></IconButton>
        </div>
        <div className="glass border-b border-line/60 px-4 py-2.5">
          <Segmented options={TABS} value={tab} onChange={setTab} color={DEV} />
        </div>
      </header>

      <main className="flex-1 px-4 py-4 safe-bottom">
        <div key={tab} className="animate-fade-up">
          <div className="flex items-center gap-2 px-1 mb-3 text-[12px] font-extrabold text-ink-4 uppercase tracking-[0.08em]">
            <Icon size={13} /> {TABS.find(t => t.id === tab)?.label}
          </div>
          {tab === 'overview' && <OverviewTab />}
          {tab === 'data' && <DataTab />}
          {tab === 'notices' && <NoticesTab />}
          {tab === 'rentals' && <RentalsTab />}
        </div>
      </main>
    </div>
  );
}
