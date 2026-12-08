import { useMemo, useState } from 'react';
import { Bell, Camera, ChevronRight, FileText, LogOut, Megaphone, PenLine, Trophy } from 'lucide-react';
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

/** 빠른 실행 — 연한 단색 타일 + 진한 원 아이콘 */
const QUICK = [
  { id: 'manual', label: '직접 작성', icon: <PenLine size={20} />, bg: '#e3ecff', color: '#1a56db' },
  { id: 'sports', label: '체육시설 대관', icon: <Trophy size={20} />, bg: '#dcf7ea', color: '#059669' },
  { id: 'notices', label: '공지사항', icon: <Megaphone size={20} />, bg: '#ffe9d9', color: '#ea580c' },
  { id: 'mine', label: '내 신고', icon: <FileText size={20} />, bg: '#ece6ff', color: '#7c3aed' },
] as const;

/**
 * 사용자 홈 — 2026-12 "Plain Campus".
 * 위쪽은 역할 색 단색 헤더(인사), AI 신고 CTA 카드가 헤더 끝에 걸쳐 있고 아래 밝은 캔버스에 섹션이 이어진다.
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
      {/* ── 역할 색 단색 헤더 ── */}
      <div className="aurora overflow-hidden rounded-b-[28px] px-5 pb-16" style={{ paddingTop: 'calc(var(--safe-top) + 14px)', ['--aurora-a' as string]: '#1a56db' }}>
        <div className="relative flex items-center justify-between">
          <SyncDot inverted />
          <div className="flex items-center gap-1.5">
            <IconButton inverted label="알림" badge={p.bellCount} onClick={p.onBell}><Bell size={21} /></IconButton>
            <IconButton inverted label="로그아웃" onClick={p.onLogout}><LogOut size={19} /></IconButton>
          </div>
        </div>
        <div className="relative mt-7 animate-fade-up">
          <p className="text-[12.5px] font-semibold text-white/90">{todayLabel} · 수원대학교 시설관리</p>
          <h1 className="display-xl text-[32px] text-white mt-2">
            안녕하세요,<br />{p.userName}님
          </h1>
          <p className="text-[14.5px] text-white/90 mt-3 font-medium">
            {inProgress.length > 0
              ? <>진행 중인 내 신고 <b className="font-bold underline decoration-2 underline-offset-2">{inProgress.length}건</b>이 있어요</>
              : '캠퍼스에서 불편한 점을 발견하셨나요?'}
          </p>
        </div>
      </div>

      {/* ── 헤드라인 CTA: AI 사진 신고 (헤더 끝에 걸쳐 있음) ── */}
      <div className="px-4 -mt-10 relative z-10">
        <button
          onClick={() => p.onAiReport()}
          className="press w-full text-left rounded-2xl p-5 bg-ai-from text-white animate-fade-up relative"
        >
          <div className="relative flex items-center gap-2 mb-4">
            <span className="inline-flex items-center text-[10.5px] font-bold px-2 h-6 rounded-full bg-white text-ai-ink">AI 자동 작성</span>
            <span className="text-[12px] font-semibold text-white/90">사진 한 장으로 신고</span>
          </div>
          <div className="relative flex items-center gap-4">
            <span className="relative w-[64px] h-[64px] rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Camera size={30} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="display-xl text-[22px]">사진 한 장으로<br />신고하기</p>
              <p className="text-[12.5px] text-white/90 mt-2 font-medium">AI가 분류·제목·긴급도를 대신 작성해요</p>
            </div>
            <span className="w-11 h-11 rounded-full bg-white text-ai-ink flex items-center justify-center shrink-0"><ChevronRight size={22} /></span>
          </div>
        </button>
      </div>

      {/* ── 빠른 실행 타일 ── */}
      <div className="px-4 mt-4 grid grid-cols-4 gap-2.5">
        {QUICK.map((q, i) => (
          <button
            key={q.id}
            onClick={() => quick(q.id)}
            className="press flex flex-col items-center gap-2.5 pt-4 pb-3.5 animate-fade-up rounded-2xl"
            style={{ background: q.bg, animationDelay: `${60 + i * 40}ms` }}
          >
            <span className="w-11 h-11 rounded-full flex items-center justify-center text-white" style={{ background: q.color }}>{q.icon}</span>
            <span className="text-[11px] font-bold leading-tight text-center break-keep px-1" style={{ color: q.color }}>{q.label}</span>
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
            <span className="mx-auto w-12 h-12 rounded-2xl bg-surface-3 text-ink-3 flex items-center justify-center mb-3"><FileText size={22} /></span>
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
