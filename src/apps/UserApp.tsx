/**
 * 재학생·교직원 사용자 앱 — 화면 오케스트레이터
 * 로그인 → 홈/내 신고/지도/공지 탭 + AI 사진 신고 · 직접 작성 · 신고 상세 · 체육시설 대관 서브 플로우
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, FileText, Home, Map as MapIcon, Megaphone, QrCode } from 'lucide-react';
import PortalLogin from '../components/PortalLogin';
import { BottomNav, type NavItem } from '../components/ui';
import { loadAnnouncements, loadReports, onStoreChange } from '../data/store';
import type { Announcement, IssueReport } from '../data/types';
import { notify } from '../lib/notify';
import { clearQrParams, readQrContext, type QrContext } from '../utils/qr';
import SportsBookingApp from './SportsBookingApp';
import AiReportFlow from './user/AiReportFlow';
import HomeScreen from './user/HomeScreen';
import ManualReportForm from './user/ManualReportForm';
import MapScreen from './user/MapScreen';
import MyReportsScreen from './user/MyReportsScreen';
import NoticesScreen from './user/NoticesScreen';
import ReportDetailScreen from './user/ReportDetailScreen';
import { DEMO_ACCOUNTS, USER_ACCOUNTS } from './user/utils';

type Tab = 'home' | 'myreports' | 'map' | 'notices';
type Screen = 'login' | Tab | 'ai-report' | 'manual-report' | 'detail' | 'sports';
type NavId = Tab | 'ai-report';

const PRIMARY = '#1a56db';

const NAV_ITEMS: NavItem<NavId>[] = [
  { id: 'home', label: '홈', icon: <Home size={22} /> },
  { id: 'myreports', label: '내 신고', icon: <FileText size={22} /> },
  { id: 'ai-report', label: '사진 신고', icon: <Camera size={24} />, accent: true },
  { id: 'map', label: '지도', icon: <MapIcon size={22} /> },
  { id: 'notices', label: '공지', icon: <Megaphone size={22} /> },
];

/** 진입 컨텍스트 (QR 스티커 또는 ?quick=report 바로가기) — 최초 1회만 읽는다 */
function readEntry(): { qr: QrContext | null; quick: boolean } {
  try {
    const qr = readQrContext();
    const quick = new URLSearchParams(window.location.search).get('quick') === 'report';
    return { qr, quick };
  } catch {
    return { qr: null, quick: false };
  }
}

export default function UserApp() {
  const [entry] = useState(readEntry);
  const [screen, setScreen] = useState<Screen>('login');
  const [tab, setTab] = useState<Tab>('home');
  const [userName, setUserName] = useState('');
  const [allReports, setAllReports] = useState<IssueReport[]>(() => loadReports());
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => loadAnnouncements());
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [changedIds, setChangedIds] = useState<Set<string>>(() => new Set());
  const [reportBuildingId, setReportBuildingId] = useState<string | undefined>(undefined);
  const [qrPending, setQrPending] = useState<QrContext | null>(entry.qr);

  // 내 신고의 마지막 확인 상태 — 상태 변경 감지용
  const prevMineRef = useRef<Map<string, IssueReport['status']>>(new Map());

  // URL 정리 (새로고침 시 다시 프리필되지 않도록)
  useEffect(() => {
    if (entry.qr || entry.quick) {
      try {
        clearQrParams();
        const url = new URL(window.location.href);
        if (url.searchParams.has('quick')) {
          url.searchParams.delete('quick');
          window.history.replaceState({}, '', url.pathname + (url.search || ''));
        }
      } catch { /* noop */ }
    }
  }, [entry]);

  const myReports = useMemo(() => allReports.filter(r => r.reportedBy === userName), [allReports, userName]);

  // 스토어 변경 구독 → 내 신고 상태 변경 알림
  useEffect(() => {
    if (!userName) return;
    const snapshot = new Map<string, IssueReport['status']>();
    loadReports().filter(r => r.reportedBy === userName).forEach(r => snapshot.set(r.id, r.status));
    prevMineRef.current = snapshot;

    const unsub = onStoreChange(() => {
      const fresh = loadReports();
      setAllReports(fresh);
      setAnnouncements(loadAnnouncements());

      const mine = fresh.filter(r => r.reportedBy === userName);
      const prev = prevMineRef.current;
      const changed: IssueReport[] = [];
      mine.forEach(r => {
        const old = prev.get(r.id);
        if (old !== undefined && old !== r.status) changed.push(r);
      });
      const next = new Map<string, IssueReport['status']>();
      mine.forEach(r => next.set(r.id, r.status));
      prevMineRef.current = next;

      if (changed.length > 0) {
        setChangedIds(s => {
          const n = new Set(s);
          changed.forEach(r => n.add(r.id));
          return n;
        });
        changed.forEach(r => {
          void notify('신고 처리 상태 변경', `${r.title} → ${r.status}`, { tone: 'success', tag: `status-${r.id}` });
        });
      }
    }, ['reports', 'announcements']);
    return unsub;
  }, [userName]);

  const selectedReport = useMemo(
    () => (selectedReportId ? allReports.find(r => r.id === selectedReportId) ?? null : null),
    [allReports, selectedReportId],
  );

  // ── Navigation helpers ─────────────────────────────────────────
  const goTab = (t: Tab) => { setTab(t); setScreen(t); setSelectedReportId(null); };
  const goHome = () => goTab('home');
  const goMyReports = () => goTab('myreports');
  const openReport = (r: IssueReport) => {
    setSelectedReportId(r.id);
    setChangedIds(s => { if (!s.has(r.id)) return s; const n = new Set(s); n.delete(r.id); return n; });
    setScreen('detail');
  };
  const startAiReport = (buildingId?: string) => { setReportBuildingId(buildingId); setScreen('ai-report'); };
  const startManualReport = (buildingId?: string) => { setReportBuildingId(buildingId); setScreen('manual-report'); };
  const onBell = () => { setChangedIds(new Set()); goMyReports(); };
  const logout = () => {
    try { localStorage.removeItem('portal_autologin_user'); } catch { /* noop */ }
    setUserName('');
    setChangedIds(new Set());
    setSelectedReportId(null);
    setQrPending(null);
    setTab('home');
    setScreen('login');
  };
  const onNav = (id: NavId) => {
    if (id === 'ai-report') startAiReport();
    else goTab(id);
  };

  // ── Login ─────────────────────────────────────────────────────
  if (screen === 'login') {
    const viaQr = !!entry.qr;
    return (
      <div className="app-container min-h-screen">
        {(viaQr || entry.quick) && (
          <div className="mx-4 mt-4 flex items-center gap-3 rounded-xl2 bg-ink text-white px-4 py-3 shadow-card animate-fade-up">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><QrCode size={18} /></span>
            <p className="text-[13px] font-semibold leading-snug">
              {viaQr ? 'QR 스티커로 접속했어요 — 로그인 후 바로 신고 화면으로 이동합니다' : '바로 신고 바로가기 — 로그인 후 사진 신고 화면으로 이동합니다'}
            </p>
          </div>
        )}
        <PortalLogin
          appType="user"
          forgotPasswordUrl="https://portal.suwon.ac.kr/enview/index.html"
          demoAccounts={DEMO_ACCOUNTS}
          onLogin={(id, pw) => {
            if (USER_ACCOUNTS[id] !== pw) return false;
            setUserName(id);
            setAllReports(loadReports());
            setAnnouncements(loadAnnouncements());
            if (entry.qr || entry.quick) {
              setQrPending(entry.qr);
              setReportBuildingId(entry.qr?.buildingId);
              setScreen('ai-report');
            } else {
              setScreen('home');
            }
            return true;
          }}
        />
      </div>
    );
  }

  // ── Sub flows (BottomNav hidden) ──────────────────────────────
  if (screen === 'sports') {
    return <SportsBookingApp onBack={goHome} userName={userName} />;
  }

  if (screen === 'ai-report') {
    return (
      <AiReportFlow
        key={`ai-${qrPending?.buildingId ?? ''}-${reportBuildingId ?? ''}`}
        userName={userName}
        qr={qrPending}
        initialBuildingId={reportBuildingId}
        onCancel={() => { setQrPending(null); goTab(tab); }}
        onMyReports={() => { setQrPending(null); goMyReports(); }}
        onHome={() => { setQrPending(null); goHome(); }}
      />
    );
  }

  if (screen === 'manual-report') {
    return (
      <ManualReportForm
        key={`manual-${reportBuildingId ?? ''}`}
        userName={userName}
        initialBuildingId={reportBuildingId}
        onCancel={() => goTab(tab)}
        onMyReports={goMyReports}
        onHome={goHome}
      />
    );
  }

  if (screen === 'detail') {
    if (!selectedReport) {
      // 신고가 삭제되었거나 찾을 수 없으면 목록으로 복귀
      return (
        <div className="app-container min-h-screen flex items-center justify-center px-6 text-center">
          <div>
            <p className="text-[15px] font-bold text-ink">신고를 찾을 수 없어요</p>
            <p className="mt-1 text-[13px] text-ink-3">삭제되었거나 더 이상 열 수 없는 신고예요.</p>
            <button onClick={goMyReports} className="press mt-4 h-11 px-5 rounded-xl bg-brand-500 text-white text-[14px] font-bold">내 신고로 돌아가기</button>
          </div>
        </div>
      );
    }
    return <ReportDetailScreen report={selectedReport} userName={userName} onBack={() => goTab(tab)} />;
  }

  // ── Tabs ──────────────────────────────────────────────────────
  return (
    <>
      {screen === 'home' && (
        <HomeScreen
          userName={userName}
          myReports={myReports}
          allReports={allReports}
          announcements={announcements}
          bellCount={changedIds.size}
          changedIds={changedIds}
          onBell={onBell}
          onLogout={logout}
          onAiReport={startAiReport}
          onManualReport={startManualReport}
          onSports={() => setScreen('sports')}
          onNotices={() => goTab('notices')}
          onMyReports={goMyReports}
          onOpenReport={openReport}
        />
      )}
      {screen === 'myreports' && (
        <MyReportsScreen reports={myReports} changedIds={changedIds} onOpen={openReport} onAiReport={() => startAiReport()} />
      )}
      {screen === 'map' && (
        <MapScreen reports={allReports} onOpenReport={openReport} onAiReport={startAiReport} onManualReport={startManualReport} />
      )}
      {screen === 'notices' && <NoticesScreen announcements={announcements} />}

      <BottomNav<NavId>
        items={NAV_ITEMS.map(it => (it.id === 'myreports' ? { ...it, badge: changedIds.size } : it))}
        active={tab}
        onChange={onNav}
        color={PRIMARY}
      />
    </>
  );
}
