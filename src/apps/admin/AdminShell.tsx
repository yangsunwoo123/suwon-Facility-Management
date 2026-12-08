import type { ReactNode } from 'react';
import { LayoutDashboard, ClipboardList, Map, Sparkles, Ellipsis, Bell, LogOut, X, ChevronRight } from 'lucide-react';
import { SyncDot, IconButton } from '../../components/ui';
import type { IssueReport } from '../../data/types';
import { ADMIN_COLOR } from './accounts';

export type AdminTab = 'dashboard' | 'list' | 'heatmap' | 'report' | 'more';

const TABS: { id: AdminTab; label: string; icon: ReactNode }[] = [
  { id: 'dashboard', label: '대시보드', icon: <LayoutDashboard size={18} /> },
  { id: 'list',      label: '신고',     icon: <ClipboardList size={18} /> },
  { id: 'heatmap',   label: '히트맵',   icon: <Map size={18} /> },
  { id: 'report',    label: 'AI 리포트', icon: <Sparkles size={18} /> },
  { id: 'more',      label: '더보기',   icon: <Ellipsis size={18} /> },
];

/** 관리자 탭 — 헤더 아래 sticky 글래스 띠. 활성 탭은 톤 배경의 알약(세그먼트)으로 표시 */
export function TabBar({ active, onChange, badges }: { active: AdminTab; onChange: (t: AdminTab) => void; badges?: Partial<Record<AdminTab, number>> }) {
  return (
    <nav className="no-print glass sticky z-20 border-b border-line/60" style={{ top: 'calc(var(--safe-top) + 64px)' }} aria-label="관리자 메뉴">
      <div className="mx-auto max-w-[1100px] px-2 md:px-4 py-2 grid grid-cols-5 gap-1 md:flex">
        {TABS.map(t => {
          const on = t.id === active;
          const badge = badges?.[t.id];
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.id)}
              className={`press relative h-12 md:h-10 md:px-4 rounded-2xl md:rounded-full flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 text-[10.5px] md:text-[13.5px] font-bold transition-colors ${on ? 'shadow-card' : 'text-ink-4 hover:text-ink-2 hover:bg-white/60'}`}
              style={on ? { color: ADMIN_COLOR, background: ADMIN_COLOR + '14' } : undefined}
            >
              <span className="relative">
                {t.icon}
                {badge ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                ) : null}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function AdminHeader({
  name, scope, pendingCount, onBell, onLogout, onNameTap,
}: {
  name: string; scope: string; pendingCount: number; onBell: () => void; onLogout: () => void; onNameTap?: () => void;
}) {
  return (
    <header className="no-print sticky top-0 z-30 aurora text-white" style={{ paddingTop: 'var(--safe-top)', ['--aurora-a' as string]: ADMIN_COLOR, ['--aurora-b' as string]: '#0ea5e9', ['--aurora-c' as string]: '#22c55e' }}>
      <div className="mx-auto max-w-[1100px] h-16 px-4 flex items-center gap-2.5">
        <button onClick={onNameTap} className="press flex-1 min-w-0 text-left flex items-center gap-3">
          <span className="w-10 h-10 rounded-leaf flex items-center justify-center text-white font-extrabold text-[15px] shrink-0 sheen ring-1 ring-white/20" style={{ background: `linear-gradient(135deg, ${ADMIN_COLOR}, #047857)` }}>
            {name.slice(0, 1)}
          </span>
          <span className="min-w-0">
            <span className="block text-[11.5px] font-bold text-white/60 truncate">관리자 · {scope}</span>
            <span className="block display text-[18px] font-extrabold truncate">{name}</span>
          </span>
        </button>
        <SyncDot inverted />
        <IconButton inverted label="미처리 신고" onClick={onBell} badge={pendingCount}><Bell size={20} /></IconButton>
        <IconButton inverted label="로그아웃" onClick={onLogout}><LogOut size={18} /></IconButton>
      </div>
    </header>
  );
}

/** 새 신고 인앱 배너 — 상단 고정, 탭하면 상세로 */
export function NewReportBanner({ report, onOpen, onClose }: { report: IssueReport; onOpen: () => void; onClose: () => void }) {
  const urgent = report.priority === 'high';
  return (
    <div className="no-print mx-auto max-w-[1100px] px-4 pt-3 animate-pop">
      <div
        className="sheen rounded-[22px] p-3 pl-4 flex items-center gap-3 shadow-float text-white"
        style={{ background: urgent ? 'linear-gradient(135deg,#ef4444,#b91c1c)' : 'linear-gradient(135deg,#1a56db,#1241b8)' }}
        role="status"
      >
        <span className="relative w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
          <span className="absolute inset-0 rounded-full bg-white/30 animate-pulse-ring" />
          <Bell size={18} className="relative" />
        </span>
        <button onClick={onOpen} className="flex-1 min-w-0 text-left">
          <span className="block text-[13.5px] font-extrabold">{urgent ? '긴급 신고 접수' : '새 신고 접수'}</span>
          <span className="block text-xs text-white/80 truncate">{report.buildingName} · {report.title}</span>
        </button>
        <button onClick={onOpen} aria-label="열기" className="press w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"><ChevronRight size={18} /></button>
        <button onClick={onClose} aria-label="닫기" className="press w-10 h-10 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10"><X size={18} /></button>
      </div>
    </div>
  );
}
