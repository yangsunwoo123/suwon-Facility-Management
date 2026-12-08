import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PortalLogin from '../components/PortalLogin';
import {
  loadReports, updateReport as storeUpdateReport, loadAnnouncements, addAnnouncement, deleteAnnouncement,
  loadSportsApplications, updateSportsApplication, addPenalty, suspendUser, unsuspendUser,
  loadMaintenanceReports, addMaintenanceReport, onStoreChange,
} from '../data/store';
import type { IssueReport, IssueStatus, Priority, Announcement, SportsApplication, SportsAppStatus, Penalty, MaintenanceReport } from '../data/types';
import { generateWeeklyReport } from '../ai';
import { notify, toast } from '../lib/notify';
import { ADMIN_ACCOUNTS, DEPT_ACCOUNTS, ADMIN_DEMO_ACCOUNTS, ADMIN_COLOR, scopeReports, scopeLabel, isZoneManager, type AdminSession } from './admin/accounts';
import { TabBar, AdminHeader, NewReportBanner, type AdminTab } from './admin/AdminShell';
import Dashboard, { type KpiKey } from './admin/Dashboard';
import ReportList, { type ListPreset, type StatusFilter } from './admin/ReportList';
import ReportDetail from './admin/ReportDetail';
import DocView from './admin/DocView';
import Heatmap from './admin/Heatmap';
import { ReportHub, ReportView } from './admin/WeeklyReport';
import QrStickers from './admin/QrStickers';
import More from './admin/More';
import { RentalDashboard, RentalDetail, type RentalTab } from './admin/Rental';

type Screen = 'login' | 'tabs' | 'detail' | 'doc-view' | 'report-view' | 'qr' | 'rental-dashboard' | 'rental-detail';

export default function AdminApp() {
  const navigate = useNavigate();
  const logoTapTimesRef = useRef<number[]>([]);

  const [screen, setScreen] = useState<Screen>('login');
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [session, setSession] = useState<AdminSession | null>(null);

  const [allReports, setAllReports] = useState<IssueReport[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [maintenanceReports, setMaintenanceReports] = useState<MaintenanceReport[]>([]);
  const [sportsApps, setSportsApps] = useState<SportsApplication[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailFrom, setDetailFrom] = useState<AdminTab>('dashboard');
  const [listStatus, setListStatus] = useState<StatusFilter>('all');
  const [listPreset, setListPreset] = useState<ListPreset>(null);
  const [heatmapBuilding, setHeatmapBuilding] = useState<string | null>(null);
  const [openedReport, setOpenedReport] = useState<MaintenanceReport | null>(null);
  const [generating, setGenerating] = useState(false);
  const [banner, setBanner] = useState<IssueReport | null>(null);
  const [rentalTab, setRentalTab] = useState<RentalTab>('pending');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // ── 범위 계산 ──────────────────────────────────────────────────
  const reports = useMemo(() => session ? scopeReports(allReports, session) : [], [allReports, session]);
  const selected = useMemo(() => selectedId ? reports.find(r => r.id === selectedId) ?? allReports.find(r => r.id === selectedId) ?? null : null, [selectedId, reports, allReports]);
  const selectedApp = useMemo(() => selectedAppId ? sportsApps.find(a => a.id === selectedAppId) ?? null : null, [selectedAppId, sportsApps]);
  const pendingCount = useMemo(() => reports.filter(r => r.status === '접수됨').length, [reports]);

  const refreshAll = useCallback(() => {
    setAllReports(loadReports());
    setAnnouncements(loadAnnouncements());
    setMaintenanceReports(loadMaintenanceReports());
    setSportsApps(loadSportsApplications());
  }, []);

  // ── 스토어 구독 + 새 신고 알림 (다른 탭/클라우드에서 들어온 신고) ──
  useEffect(() => {
    if (!session) return;
    const seen = new Set(scopeReports(loadReports(), session).map(r => r.id));
    const checkNew = () => {
      if (session.type === 'rental') return;
      const scoped = scopeReports(loadReports(), session);
      const fresh = scoped.filter(r => !seen.has(r.id));
      scoped.forEach(r => seen.add(r.id));
      if (fresh.length === 0) return;
      const top = fresh.find(r => r.priority === 'high') ?? fresh[0];
      setBanner(top);
      void notify(top.priority === 'high' ? '긴급 신고 접수' : '새 신고 접수', `${top.buildingName} · ${top.title}`, { tone: top.priority === 'high' ? 'danger' : 'info', tag: top.id });
    };
    return onStoreChange(() => { refreshAll(); checkNew(); }, ['reports', 'announcements', 'maintenance_reports', 'sports_apps', 'penalties', 'suspensions']);
  }, [session, refreshAll]);

  // ── 로그인 / 로그아웃 ────────────────────────────────────────────
  const handleAdminLogin = (id: string, pw: string): boolean => {
    const loginId = id.toLowerCase();
    const validPw = pw === '1234' || pw === 'admin';
    if (!validPw) return false;
    let next: AdminSession | null = null;
    if (loginId === 'admin') {
      next = { type: 'maintenance', isSuper: true, zone: 'C', name: '통합 관리자 (환경관리팀)' };
    } else if (loginId === 'rental' || loginId === 'rental1' || loginId === 'rental2') {
      next = { type: 'rental', isSuper: false, zone: 'C', name: '시설 대관팀' };
    } else {
      const deptAcc = DEPT_ACCOUNTS.find(a => a.id === loginId);
      if (deptAcc) next = { type: deptAcc.type, isSuper: false, zone: 'C', name: deptAcc.name };
      else {
        const account = ADMIN_ACCOUNTS.find(a => a.id === loginId);
        if (account) next = { type: 'maintenance', isSuper: false, zone: account.zone, name: account.name };
      }
    }
    if (!next) return false;
    refreshAll();
    setSession(next);
    setTab('dashboard');
    setBanner(null);
    setScreen(next.type === 'rental' ? 'rental-dashboard' : 'tabs');
    return true;
  };

  const handleLogout = () => {
    localStorage.removeItem('portal_autologin_admin');
    setSession(null);
    setScreen('login');
    setSelectedId(null);
    setSelectedAppId(null);
    setBanner(null);
  };

  const handleLogoTap = () => {
    const now = Date.now();
    const recent = [...logoTapTimesRef.current.filter(t => now - t < 5000), now];
    logoTapTimesRef.current = recent;
    if (recent.length >= 5) {
      logoTapTimesRef.current = [];
      navigate('/dev');
    }
  };

  // ── 신고 처리 ───────────────────────────────────────────────────
  const updateStatus = (reportId: string, status: IssueStatus) => {
    storeUpdateReport(reportId, { status, updatedAt: new Date().toISOString() });
    setAllReports(loadReports());
    toast({ title: `상태를 '${status}'(으)로 변경했습니다`, tone: status === '완료' ? 'success' : status === '보류' ? 'warning' : 'info' });
  };
  const updatePriority = (reportId: string, priority: Priority) => {
    storeUpdateReport(reportId, { priority, updatedAt: new Date().toISOString() });
    setAllReports(loadReports());
  };
  const addComment = (reportId: string, text: string) => {
    if (!session) return;
    const target = allReports.find(r => r.id === reportId);
    if (!target) return;
    const comment = { id: `c-${Date.now()}`, author: session.name, role: 'admin' as const, text, createdAt: new Date().toISOString() };
    storeUpdateReport(reportId, { comments: [...target.comments, comment], updatedAt: new Date().toISOString() });
    setAllReports(loadReports());
  };

  const openReport = (r: IssueReport, from: AdminTab = tab) => {
    setSelectedId(r.id);
    setDetailFrom(from);
    setBanner(b => (b?.id === r.id ? null : b));
    setScreen('detail');
  };

  // ── 공지 ───────────────────────────────────────────────────────
  const postAnnouncement = (title: string, content: string) => {
    if (!session) return;
    addAnnouncement({ id: `ANN-${Date.now()}`, title, content, author: session.name, authorRole: 'admin', postedAt: new Date().toISOString() });
    setAnnouncements(loadAnnouncements());
  };
  const removeAnnouncement = (id: string) => { deleteAnnouncement(id); setAnnouncements(loadAnnouncements()); };

  // ── AI 주간 리포트 ──────────────────────────────────────────────
  const generateReport = async () => {
    if (!session || generating) return;
    setGenerating(true);
    try {
      const report = await generateWeeklyReport(reports, { generatedBy: session.name });
      addMaintenanceReport(report);
      setMaintenanceReports(loadMaintenanceReports());
      setOpenedReport(report);
      setScreen('report-view');
      toast({ title: '주간 리포트를 생성했습니다', body: `${report.weekStart} ~ ${report.weekEnd}`, tone: report.model === 'offline-template' ? 'info' : 'ai' });
    } catch (e) {
      toast({ title: '리포트 생성에 실패했습니다', body: e instanceof Error ? e.message : '잠시 후 다시 시도하세요', tone: 'danger' });
    } finally {
      setGenerating(false);
    }
  };

  // ── 대관팀 ──────────────────────────────────────────────────────
  const setAppStatus = (id: string, status: SportsAppStatus) => {
    updateSportsApplication(id, { status, updatedAt: new Date().toISOString() });
    setSportsApps(loadSportsApplications());
  };

  // ════════════════════════════════════════════════════════════════
  if (screen === 'login' || !session) {
    return (
      <div className="app-container">
        <PortalLogin appType="admin" onLogin={handleAdminLogin} onLogoTap={handleLogoTap} demoAccounts={ADMIN_DEMO_ACCOUNTS} />
      </div>
    );
  }

  // ── 시설 대관팀 ──────────────────────────────────────────────────
  if (session.type === 'rental') {
    if (screen === 'rental-detail' && selectedApp) {
      return (
        <div className="app-container">
          <RentalDetail
            key={selectedApp.id}
            app={selectedApp}
            adminName={session.name}
            onBack={() => setScreen('rental-dashboard')}
            onSetStatus={s => setAppStatus(selectedApp.id, s)}
            onAddPenalty={(p: Penalty) => addPenalty(p)}
            onSuspend={() => suspendUser(selectedApp.applicantId, session.name)}
            onUnsuspend={() => unsuspendUser(selectedApp.applicantId)}
          />
        </div>
      );
    }
    return (
      <div className="app-container">
        <RentalDashboard
          apps={sportsApps}
          tab={rentalTab}
          onTab={setRentalTab}
          onOpen={a => { setSelectedAppId(a.id); setScreen('rental-detail'); }}
          onLogout={handleLogout}
        />
      </div>
    );
  }

  // ── 시설관리 관리자 (전체 화면 분기) ─────────────────────────────
  const showZone = session.isSuper || session.type !== 'maintenance';
  const showDept = session.isSuper;
  const managerTitle = session.name;

  if (screen === 'detail' && selected) {
    return (
      <div className="app-container wide">
        <ReportDetail
          report={selected}
          color={ADMIN_COLOR}
          onBack={() => { setScreen('tabs'); setTab(detailFrom); }}
          onStatus={s => updateStatus(selected.id, s)}
          onPriority={p => updatePriority(selected.id, p)}
          onComment={t => addComment(selected.id, t)}
          onDoc={() => setScreen('doc-view')}
        />
      </div>
    );
  }

  if (screen === 'doc-view' && selected) {
    return (
      <div className="app-container wide">
        <DocView
          report={selected}
          managerTitle={selected.midManagerName ?? managerTitle}
          managerName={session.name}
          color={ADMIN_COLOR}
          onBack={() => setScreen('detail')}
          headerBadge={selected.midStatus === '1차승인' ? '1차승인 완료' : undefined}
        />
      </div>
    );
  }

  if (screen === 'report-view' && openedReport) {
    return (
      <div className="app-container wide">
        <ReportView report={openedReport} onBack={() => { setScreen('tabs'); setTab('report'); }} />
      </div>
    );
  }

  if (screen === 'qr') {
    return (
      <div className="app-container wide">
        <QrStickers onBack={() => { setScreen('tabs'); setTab('more'); }} defaultZone={isZoneManager(session) ? session.zone : null} />
      </div>
    );
  }

  // ── 탭 화면 ─────────────────────────────────────────────────────
  return (
    <div className="app-container wide min-h-screen">
      <AdminHeader
        name={session.name}
        scope={scopeLabel(session)}
        pendingCount={pendingCount}
        onBell={() => { setListStatus('접수됨'); setListPreset(null); setTab('list'); }}
        onLogout={handleLogout}
        onNameTap={() => setTab('more')}
      />
      <TabBar active={tab} onChange={t => { setTab(t); if (t !== 'list') setListPreset(null); if (t !== 'heatmap') setHeatmapBuilding(null); }} badges={{ list: pendingCount }} />

      {banner && <NewReportBanner report={banner} onOpen={() => openReport(banner, tab)} onClose={() => setBanner(null)} />}

      {tab === 'dashboard' && (
        <Dashboard
          reports={reports}
          announcements={announcements}
          showZone={showZone}
          showDept={showDept}
          onKpi={(k: KpiKey) => { setListPreset(k); setListStatus('all'); setTab('list'); }}
          onOpenReport={r => openReport(r, 'dashboard')}
          onOpenList={() => { setListPreset(null); setListStatus('all'); setTab('list'); }}
          onOpenHeatmap={b => { setHeatmapBuilding(b ?? null); setTab('heatmap'); }}
          onOpenMore={() => setTab('more')}
        />
      )}
      {tab === 'list' && (
        <ReportList
          reports={reports}
          status={listStatus}
          onStatus={setListStatus}
          preset={listPreset}
          onPreset={setListPreset}
          showZone={showZone}
          showDept={showDept}
          onOpen={r => openReport(r, 'list')}
        />
      )}
      {tab === 'heatmap' && (
        <Heatmap
          reports={reports}
          myZone={isZoneManager(session) ? session.zone : null}
          initialBuilding={heatmapBuilding}
          onOpenReport={r => openReport(r, 'heatmap')}
        />
      )}
      {tab === 'report' && (
        <ReportHub
          saved={maintenanceReports}
          scopedReports={reports}
          generating={generating}
          onGenerate={generateReport}
          onOpen={r => { setOpenedReport(r); setScreen('report-view'); }}
        />
      )}
      {tab === 'more' && (
        <More
          session={session}
          announcements={announcements}
          onPost={postAnnouncement}
          onDelete={removeAnnouncement}
          onOpenQr={() => setScreen('qr')}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
