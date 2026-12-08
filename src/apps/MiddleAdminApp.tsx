import { useCallback, useEffect, useMemo, useState } from 'react';
import PortalLogin, { type DemoAccount } from '../components/PortalLogin';
import { BUILDINGS } from '../data/campus';
import { loadReports, updateReport as storeUpdateReport, onStoreChange } from '../data/store';
import type { IssueReport, ZoneId } from '../data/types';
import { notify, toast } from '../lib/notify';
import DocView from './admin/DocView';
import { MidDashboard, MidDetail } from './midadmin/MidScreens';
import { MID_COLOR, isPendingMid, type MidTab } from './midadmin/shared';

type Screen = 'login' | 'dashboard' | 'detail' | 'document';

interface MidAccount {
  id: string;
  zone: ZoneId;
  name: string;
  title: string;
}

const MID_ACCOUNTS: MidAccount[] = [
  { id: 'mid_1', zone: 'A', name: '1구역 중간관리자', title: '인문사회융합대학 교학조교' },
  { id: 'mid_2', zone: 'B', name: '2구역 중간관리자', title: '혁신공과대학 교학조교' },
  { id: 'mid_3', zone: 'C', name: '3구역 중간관리자', title: '공학관 교학조교' },
  { id: 'mid_4', zone: 'D', name: '4구역 중간관리자', title: '도서관·SW 교학조교' },
  { id: 'mid_5', zone: 'E', name: '5구역 중간관리자', title: '음악·경영 교학조교' },
  { id: 'mid_6', zone: 'F', name: '6구역 중간관리자', title: '대학본부 담당자' },
];

const MID_DEMO_ACCOUNTS: DemoAccount[] = MID_ACCOUNTS.map(a => ({ id: a.id, pw: '1234', label: `${a.name} · ${a.title}` }));

const getZoneBuildings = (acc: MidAccount) => BUILDINGS.filter(b => b.zone === acc.zone).map(b => b.id);
const scopeFor = (acc: MidAccount) => {
  const zb = getZoneBuildings(acc);
  return (r: IssueReport) => zb.includes(r.buildingId) || r.zone === acc.zone;
};

export default function MiddleAdminApp() {
  const [screen, setScreen] = useState<Screen>('login');
  const [account, setAccount] = useState<MidAccount | null>(null);
  const [allReports, setAllReports] = useState<IssueReport[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<MidTab>('검토중');

  const reports = useMemo(() => account ? allReports.filter(scopeFor(account)) : [], [allReports, account]);
  const selected = useMemo(() => selectedId ? reports.find(r => r.id === selectedId) ?? null : null, [selectedId, reports]);

  const refreshReports = useCallback(() => setAllReports(loadReports()), []);

  // 스토어 구독 + 내 구역에 새 검토 대기 신고가 들어오면 알림
  useEffect(() => {
    if (!account) return;
    const inScope = scopeFor(account);
    const seen = new Set(loadReports().filter(inScope).filter(isPendingMid).map(r => r.id));
    const checkNew = () => {
      const pending = loadReports().filter(inScope).filter(isPendingMid);
      const fresh = pending.filter(r => !seen.has(r.id));
      pending.forEach(r => seen.add(r.id));
      if (fresh.length === 0) return;
      const top = fresh.find(r => r.priority === 'high') ?? fresh[0];
      void notify(top.priority === 'high' ? '긴급 신고 검토 요청' : '새 신고 검토 요청', `${top.buildingName} · ${top.title}`, { tone: top.priority === 'high' ? 'danger' : 'info', tag: top.id });
    };
    return onStoreChange(() => { refreshReports(); checkNew(); }, ['reports']);
  }, [account, refreshReports]);

  const handleLogin = (id: string, pw: string): boolean => {
    if (pw !== '1234') return false;
    const acc = MID_ACCOUNTS.find(a => a.id === id.toLowerCase());
    if (!acc) return false;
    setAccount(acc);
    setAllReports(loadReports());
    setTab('검토중');
    setScreen('dashboard');
    return true;
  };

  const handleLogout = () => {
    localStorage.removeItem('portal_autologin_mid');
    setAccount(null);
    setSelectedId(null);
    setScreen('login');
  };

  const handleApprove = () => {
    if (!selected || !account) return;
    storeUpdateReport(selected.id, {
      midStatus: '1차승인',
      midManagerName: account.title,
      midApprovedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    refreshReports();
    toast({ title: '1차 승인했습니다', body: `${selected.buildingName} · ${selected.title}`, tone: 'success' });
    setTab('1차승인');
    setScreen('dashboard');
  };

  const handleReject = (note: string) => {
    if (!selected || !note.trim()) return;
    storeUpdateReport(selected.id, {
      midStatus: '반려',
      midManagerNote: note,
      status: '보류',
      updatedAt: new Date().toISOString(),
    });
    refreshReports();
    toast({ title: '반려했습니다', body: note, tone: 'warning' });
    setTab('반려');
    setScreen('dashboard');
  };

  if (screen === 'login' || !account) {
    return (
      <div className="app-container">
        <PortalLogin appType="mid" onLogin={handleLogin} demoAccounts={MID_DEMO_ACCOUNTS} />
      </div>
    );
  }

  if (screen === 'document' && selected) {
    return (
      <div className="app-container">
        <DocView
          report={selected}
          managerTitle={account.title}
          managerName={account.name}
          color={MID_COLOR}
          onBack={() => setScreen('detail')}
          headerBadge="1차승인"
        />
      </div>
    );
  }

  if (screen === 'detail' && selected) {
    return (
      <div className="app-container">
        <MidDetail
          report={selected}
          onBack={() => setScreen('dashboard')}
          onApprove={handleApprove}
          onReject={handleReject}
          onDoc={() => setScreen('document')}
        />
      </div>
    );
  }

  return (
    <div className="app-container">
      <MidDashboard
        reports={reports}
        zone={account.zone}
        name={account.name}
        title={account.title}
        tab={tab}
        onTab={setTab}
        onOpen={r => { setSelectedId(r.id); setScreen('detail'); }}
        onLogout={handleLogout}
      />
    </div>
  );
}
