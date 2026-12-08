import { useMemo, useState } from 'react';
import { Bell, Camera, ChevronRight, FileText, LogOut, Megaphone, PenLine, Sparkles, Trophy } from 'lucide-react';
import { Button, Card, IconButton, SectionTitle, SyncDot } from '../../components/ui';
import type { Announcement, Building, IssueReport } from '../../data/types';
import { BuildingSheet, CampusMap, NoticeCard, NotifyPermissionCard, ProgressCard } from './components';
import { isActiveReport } from './utils';

interface Props {
  userName: string;
  myReports: IssueReport[];
  allReports: IssueReport[];
  announcements: Announcement[];
  bellCount: number;
  changedIds: Set<string>;
  onBell: () => void;
  onLogout: () => void;
  onAiReport: (buildingId?: string) => void;
  onManualReport: (buildingId?: string) => void;
  onSports: () => void;
  onNotices: () => void;
  onMyReports: () => void;
  onOpenReport: (r: IssueReport) => void;
}

/** 빠른 실행 — Material 3 Expressive 식 "톤 컨테이너": 타일 전체를 연한 역할 색으로 채우고 아이콘은 진한 원 */
const QUICK = [
  { id: 'manual', label: '직접 작성', icon: <PenLine size={20} />, bg: '#e3ecff', color: '#1a56db' },
  { id: 'sports', label: '체육시설 대관', icon: <Trophy size={20} />, bg: '#dcf7ea', color: '#059669' },
  { id: 'notices', label: '공지사항', icon: <Megaphone size={20} />, bg: '#ffe9d9', color: '#ea580c' },
  { id: 'mine', label: '내 신고', icon: <FileText size={20} />, bg: '#ece6ff', color: '#7c3aed' },
] as const;

/**
 * 사용자 홈 — 2026-12 "Expressive Aurora".
 * 위쪽은 어두운 오로라 히어로(큰 인사 서체), AI 신고 CTA 카드가 히어로 끝에 걸쳐 떠 있고,
 * 아래 밝은 캔버스에 벤토 섹션이 이어진다.
 */
export default function HomeScreen(p: Props) {
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [sel, setSel] = useState<{ building: Building; reports: IssueReport[] } | null>(null);

  const inProgress = useMemo(
    () => [...p.myReports].filter(isActiveReport).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [p.myReports],
  );
  const activeBuildings = useMemo(() => new Set(p.allReports.filter(isActiveReport).map(r => r.buildingId)).size, [p.allReports]);
  const todayLabel = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

  const quick = (id: typeof QUICK[number]['id']) => {
    if (id === 'manual') p.onManualReport();
    else if (id === 'sports') p.onSports();
    else if (id === 'notices') p.onNotices();
    else p.onMyReports();
  };

  return (
    <div className="app-container pb-32">
      {/* ── 다크 오로라 히어로 ── */}
      <div className="aurora overflow-hidden rounded-b-[40px] px-5 pb-20" style={{ paddingTop: 'calc(var(--safe-top) + 14px)' }}>
        <span aria-hidden className="blob absolute -right-14 top-6 w-56 h-56 opacity-50 blur-2xl pointer-events-none" style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }} />
        <div className="relative flex items-center justify-between">
          <SyncDot inverted />
          <div className="flex items-center gap-1.5">
            <IconButton inverted label="알림" badge={p.bellCount} onClick={p.onBell}><Bell size={21} /></IconButton>
            <IconButton inverted label="로그아웃" onClick={p.onLogout}><LogOut size={19} /></IconButton>
          </div>
        </div>
        <div className="relative mt-7 animate-fade-up">
          <p className="text-[12.5px] font-bold text-white/60">{todayLabel} · 수원대학교 시설관리</p>
          <h1 className="display-xl text-[36px] text-white mt-2">
            안녕하세요,<br />{p.userName}님 👋
          </h1>
          <p className="text-[14.5px] text-white/70 mt-3 font-medium">
            {inProgress.length > 0
              ? <>진행 중인 내 신고 <b className="text-cyan-300 font-extrabold">{inProgress.length}건</b>이 있어요</>
              : '캠퍼스에서 불편한 점을 발견하셨나요?'}
          </p>
        </div>
      </div>

      {/* ── 헤드라인 CTA: AI 사진 신고 (히어로 끝에 걸쳐 떠 있음) ── */}
      <div className="px-4 -mt-12 relative z-10">
        <button
          onClick={() => p.onAiReport()}
          className="press sheen w-full text-left rounded-leaf p-5 ai-mesh text-white animate-fade-up overflow-hidden relative ring-1 ring-white/30"
          style={{ boxShadow: '0 28px 56px -20px rgba(109,40,217,.7), 0 8px 20px -8px rgba(37,99,235,.4)' }}
        >
          <span aria-hidden className="blob absolute -right-12 -bottom-16 w-48 h-48 bg-white/20 blur-xl pointer-events-none" />
          <div className="relative flex items-center gap-2 mb-5">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2 h-6 rounded-full bg-white text-ai-ink"><Sparkles size={11} />AI</span>
            <span className="text-[12px] font-bold text-white/85">가장 빠른 신고 · 약 10초</span>
          </div>
          <div className="relative flex items-center gap-4">
            <span className="relative w-[68px] h-[68px] rounded-leaf bg-white/20 flex items-center justify-center shrink-0 ring-1 ring-white/40 overflow-hidden">
              <Camera size={32} />
              <span aria-hidden className="absolute inset-x-2 h-[2px] bg-white/80 rounded-full animate-scan" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="display-xl text-[24px]">사진 한 장으로<br />신고하기</p>
              <p className="text-[12.5px] text-white/85 mt-2 font-medium">AI가 분류·제목·긴급도를 대신 작성해요</p>
            </div>
            <span className="w-11 h-11 rounded-full bg-white text-ai-ink flex items-center justify-center shrink-0 shadow-card"><ChevronRight size={22} /></span>
          </div>
        </button>
      </div>

      {/* ── 빠른 실행: 톤 컨테이너 타일 ── */}
      <div className="px-4 mt-4 grid grid-cols-4 gap-2.5">
        {QUICK.map((q, i) => (
          <button
            key={q.id}
            onClick={() => quick(q.id)}
            className={`press flex flex-col items-center gap-2.5 pt-4 pb-3.5 animate-fade-up hover:-translate-y-0.5 transition ${i % 2 ? 'rounded-leaf-r' : 'rounded-leaf'}`}
            style={{ background: q.bg, animationDelay: `${60 + i * 40}ms` }}
          >
            <span className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-card" style={{ background: q.color }}>{q.icon}</span>
            <span className="text-[11px] font-extrabold leading-tight text-center break-keep px-1" style={{ color: q.color }}>{q.label}</span>
          </button>
        ))}
      </div>

      {/* ── 내 신고 진행 현황 ── */}
      <section className="mt-9 px-4">
        <SectionTitle action={p.myReports.length > 0 && (
          <button onClick={p.onMyReports} className="press text-[12.5px] font-bold text-brand-500 flex items-center gap-0.5 h-8 px-2 rounded-full hover:bg-brand-50">전체보기 <ChevronRight size={14} /></button>
        )}>내 신고 진행 현황</SectionTitle>
        {inProgress.length === 0 ? (
          <Card className="text-center py-7">
            <span className="mx-auto w-12 h-12 rounded-leaf bg-surface-3 text-ink-4 flex items-center justify-center mb-3"><FileText size={22} /></span>
            <p className="text-[15px] font-extrabold text-ink tracking-tight">{p.myReports.length > 0 ? '진행 중인 신고가 없어요' : '아직 신고가 없어요'}</p>
            <p className="text-xs text-ink-3 mt-1">불편한 점을 발견했다면 사진 한 장으로 시작해보세요</p>
            <Button variant="ai" size="sm" className="mt-4" icon={<Camera size={16} />} onClick={() => p.onAiReport()}>사진으로 신고</Button>
          </Card>
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2">
            {inProgress.slice(0, 6).map((r, i) => (
              <ProgressCard key={r.id} report={r} highlight={p.changedIds.has(r.id)} onClick={() => p.onOpenReport(r)} style={{ animationDelay: `${i * 50}ms` }} />
            ))}
          </div>
        )}
      </section>

      {/* ── 캠퍼스 현황 ── */}
      <section className="mt-9 px-4">
        <SectionTitle action={activeBuildings > 0 && (
          <span className="text-[11.5px] font-bold text-danger bg-red-50 px-2.5 h-7 inline-flex items-center rounded-full">건물 {activeBuildings}곳 진행 중</span>
        )}>캠퍼스 현황</SectionTitle>
        <CampusMap
          reports={p.allReports}
          zoneFilter={zoneFilter}
          onZoneFilter={setZoneFilter}
          onBuildingTap={(building, reports) => setSel({ building, reports })}
        />
      </section>

      {/* ── 공지 ── */}
      <section className="mt-9 px-4">
        <SectionTitle action={(
          <button onClick={p.onNotices} className="press text-[12.5px] font-bold text-brand-500 flex items-center gap-0.5 h-8 px-2 rounded-full hover:bg-brand-50">전체보기 <ChevronRight size={14} /></button>
        )}>공지사항</SectionTitle>
        {p.announcements.length === 0 ? (
          <Card className="text-center py-6"><p className="text-[13.5px] text-ink-3">새 공지가 없어요</p></Card>
        ) : (
          <div className="space-y-2.5">
            {p.announcements.slice(0, 2).map((a, i) => <NoticeCard key={a.id} a={a} onClick={p.onNotices} style={{ animationDelay: `${i * 50}ms` }} />)}
          </div>
        )}
      </section>

      <section className="mt-6 px-4">
        <NotifyPermissionCard />
      </section>

      <BuildingSheet
        sel={sel}
        onClose={() => setSel(null)}
        onOpenReport={r => { setSel(null); p.onOpenReport(r); }}
        onAiReport={id => { setSel(null); p.onAiReport(id); }}
        onManualReport={id => { setSel(null); p.onManualReport(id); }}
      />
    </div>
  );
}
