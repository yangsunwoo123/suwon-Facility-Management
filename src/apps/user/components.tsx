/**
 * 사용자 앱 공용 컴포넌트 — 신고 카드, 캠퍼스 지도, 건물 시트, 건물 선택기, 중복 시트, 성공 화면 등
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle, Bell, Camera, Check, ChevronRight, Loader2, LocateFixed, MapPin, MessageCircle, PenLine, QrCode, RotateCw, Search, Sparkles, Users, X,
} from 'lucide-react';
import { Badge, Button, Card, Chip, Input, PriorityBadge, Sheet, StatusBadge, AiBadge, EmptyState } from '../../components/ui';
import { BUILDINGS, CATEGORIES, DEPARTMENTS, ZONES } from '../../data/campus';
import type { Building, DepartmentId, GeoFix, IssueCategory, IssueReport, Priority, Announcement } from '../../data/types';
import { fmtDistance, isOnCampus, nearestBuildings, type NearbyBuilding } from '../../data/geo';
import { geoErrorMessage, geoPermissionGranted, geoSupported, locate } from '../../lib/geolocate';
import type { DuplicateMatch } from '../../ai';
import { requestNotifyPermission, notifyPermission, toast } from '../../lib/notify';
import { expectedResponse, placeLabel, relativeTime, zoneOf, zoneShort, PRIORITY_LABEL } from './utils';

const BRAND = '#1a56db';

// ── 작은 태그들 ───────────────────────────────────────────────────
export function SourceTag({ source }: { source?: IssueReport['source'] }) {
  if (source === 'ai') return <AiBadge label="AI 사진" />;
  if (source === 'qr') return <Badge size="xs" color="#0f172a" bg="#eef2f8" icon={<QrCode size={10} />}>QR</Badge>;
  return null;
}

export function DupPill({ count, size = 'xs' }: { count?: number; size?: 'xs' | 'sm' }) {
  if (!count) return null;
  return <Badge size={size} color="#4c1d95" bg="#f3f0ff" icon={<Users size={size === 'xs' ? 10 : 12} />}>+{count}명 같은 문제</Badge>;
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line last:border-0">
      <span className="w-[72px] shrink-0 text-[12.5px] font-bold text-ink-4 pt-px">{label}</span>
      <span className="flex-1 min-w-0 text-[14px] text-ink break-keep">{children}</span>
    </div>
  );
}

// ── 신고 리스트 카드 ──────────────────────────────────────────────
export function ReportCard({ report, onClick, highlight, style, compact }: {
  report: IssueReport; onClick?: () => void; highlight?: boolean; style?: CSSProperties; compact?: boolean;
}) {
  const cat = CATEGORIES.find(c => c.id === report.category);
  return (
    <Card
      padded={false}
      interactive={!!onClick}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={e => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}
      className={`overflow-hidden animate-fade-up ${highlight ? 'ring-2 ring-brand-300 border-transparent' : ''}`}
      style={style}
    >
      <div className={`flex gap-3 ${compact ? 'p-3' : 'p-3.5'}`}>
        {report.imageUrl ? (
          <img src={report.imageUrl} alt="" className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} rounded-xl object-cover shrink-0 bg-surface-3`} />
        ) : (
          <div className={`${compact ? 'w-12 h-12 text-xl' : 'w-16 h-16 text-2xl'} rounded-xl bg-surface-3 flex items-center justify-center shrink-0`}>
            {cat?.icon ?? '📋'}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap mb-1">
            <StatusBadge status={report.status} size="xs" />
            <PriorityBadge priority={report.priority} size="xs" />
            <SourceTag source={report.source} />
            {highlight && <Badge size="xs" color="#1a56db" bg="#eef4ff" icon={<Bell size={10} />}>변경</Badge>}
          </div>
          <p className="text-[14.5px] font-bold text-ink truncate">{report.title}</p>
          <p className="text-xs text-ink-3 truncate mt-0.5">{placeLabel(report)}</p>
          <div className="flex items-center justify-between mt-1.5 gap-2">
            <span className="text-[11px] text-ink-4 font-semibold shrink-0">{relativeTime(report.reportedAt)}</span>
            <div className="flex items-center gap-1 min-w-0">
              <DupPill count={report.duplicateCount} />
              {report.comments.length > 0 && (
                <Badge size="xs" color="#1a56db" bg="#eef4ff" icon={<MessageCircle size={10} />}>{report.comments.length}</Badge>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── 홈 가로 스크롤 진행 카드 ──────────────────────────────────────
const STEP_INDEX: Record<IssueReport['status'], number> = { '접수됨': 1, '처리중': 3, '완료': 4, '보류': 2 };

export function ProgressCard({ report, onClick, highlight, style }: {
  report: IssueReport; onClick: () => void; highlight?: boolean; style?: CSSProperties;
}) {
  const cat = CATEGORIES.find(c => c.id === report.category);
  const rejected = report.midStatus === '반려';
  const filled = rejected ? 1 : report.midStatus === '1차승인' && report.status === '접수됨' ? 2 : STEP_INDEX[report.status];
  const stepLabel = rejected ? '반려됨' : report.status === '접수됨' ? (report.midStatus === '1차승인' ? '1차 승인 완료' : '1차 검토 중') : report.status === '처리중' ? '담당 팀 처리 중' : report.status === '완료' ? '처리 완료' : '보류 중';
  return (
    <button
      onClick={onClick}
      className={`press shrink-0 w-[248px] text-left bg-white border rounded-xl2 shadow-card p-3.5 animate-fade-up ${highlight ? 'border-brand-300 ring-2 ring-brand-100' : 'border-line'}`}
      style={style}
    >
      <div className="flex items-center gap-2.5">
        {report.imageUrl ? (
          <img src={report.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover bg-surface-3" />
        ) : (
          <span className="w-10 h-10 rounded-lg bg-surface-3 flex items-center justify-center text-lg">{cat?.icon}</span>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold text-ink truncate">{report.title}</p>
          <p className="text-[11.5px] text-ink-3 truncate">{placeLabel(report)}</p>
        </div>
      </div>
      <div className="flex items-center gap-1 mt-2.5 flex-wrap">
        <StatusBadge status={report.status} size="xs" />
        <PriorityBadge priority={report.priority} size="xs" />
        <DupPill count={report.duplicateCount} />
      </div>
      <div className="mt-3 flex gap-1">
        {[1, 2, 3, 4].map(i => (
          <span
            key={i}
            className="h-1.5 flex-1 rounded-full"
            style={{ background: i <= filled ? (rejected ? '#dc2626' : report.status === '완료' ? '#16a34a' : BRAND) : '#e6eaf2' }}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-semibold" style={{ color: rejected ? '#dc2626' : '#64748b' }}>{stepLabel} · {relativeTime(report.updatedAt)}</p>
    </button>
  );
}

// ── 공지 카드 ─────────────────────────────────────────────────────
export function NoticeCard({ a, style, expanded, onClick }: { a: Announcement; style?: CSSProperties; expanded?: boolean; onClick?: () => void }) {
  const dev = a.authorRole === 'dev';
  return (
    <Card interactive={!!onClick} onClick={onClick} className="animate-fade-up" style={style}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[15px] font-extrabold text-ink leading-snug">{a.title}</h3>
        <Badge size="xs" color={dev ? '#7c3aed' : '#1a56db'} bg={dev ? '#f3e8ff' : '#eef4ff'}>{dev ? '개발팀' : '시설관리'}</Badge>
      </div>
      <p className={`mt-1.5 text-[13.5px] leading-relaxed text-ink-2 ${expanded ? 'whitespace-pre-wrap' : 'line-clamp-2'}`}>{a.content}</p>
      <p className="mt-2.5 text-[11.5px] text-ink-4 font-semibold">{a.author} · {relativeTime(a.postedAt)}</p>
    </Card>
  );
}

// ── 알림 권한 카드 ────────────────────────────────────────────────
export function NotifyPermissionCard() {
  const [state, setState] = useState(() => notifyPermission());
  if (state !== 'default') return null;
  return (
    <Card className="flex items-center gap-3 animate-fade-up">
      <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center shrink-0"><Bell size={20} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold text-ink">처리 결과를 알림으로 받아보세요</p>
        <p className="text-xs text-ink-3 mt-0.5">접수·완료 때 바로 알려드려요</p>
      </div>
      <Button
        size="sm"
        onClick={async () => {
          const ok = await requestNotifyPermission();
          setState(notifyPermission());
          toast(ok ? { title: '알림이 켜졌어요', tone: 'success' } : { title: '알림이 꺼져 있어요', body: '브라우저 설정에서 다시 켤 수 있어요', tone: 'warning' });
        }}
      >켜기</Button>
    </Card>
  );
}

// ── 캠퍼스 지도 ───────────────────────────────────────────────────
export function CampusMap({ reports, zoneFilter, onZoneFilter, onBuildingTap, tall }: {
  reports: IssueReport[];
  zoneFilter: string;
  onZoneFilter: (z: string) => void;
  onBuildingTap: (b: Building, active: IssueReport[]) => void;
  tall?: boolean;
}) {
  const byBuilding = useMemo(() => {
    const acc: Record<string, IssueReport[]> = {};
    reports.forEach(r => { if (r.status !== '완료') (acc[r.buildingId] ??= []).push(r); });
    return acc;
  }, [reports]);

  return (
    <Card padded={false} className="overflow-hidden">
      {/* 구역 필터: 7칸 그리드 — 390px에서도 스크롤 없이 전부 보이게 */}
      <div className="grid grid-cols-7 gap-1 px-2.5 py-2 border-b border-line/70">
        {['ALL', ...ZONES.map(z => z.id)].map(zid => {
          const z = ZONES.find(x => x.id === zid);
          const on = zoneFilter === zid;
          const color = z?.color ?? BRAND;
          return (
            <button
              key={zid}
              onClick={() => onZoneFilter(zid)}
              aria-pressed={on}
              className={`press h-9 rounded-full flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap transition ${on ? 'text-white shadow-card' : 'bg-surface-3/80 text-ink-2'}`}
              style={on ? { background: color } : undefined}
            >
              {z && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: on ? 'rgba(255,255,255,.85)' : color }} />}
              {zid === 'ALL' ? '전체' : zoneShort(zid)}
            </button>
          );
        })}
      </div>

      <div className="relative w-full select-none">
        <img src="/campus-map.jpg" alt="수원대학교 캠퍼스 지도" className={`w-full block ${tall ? '' : ''}`} draggable={false} />
        {BUILDINGS.filter(b => zoneFilter === 'ALL' || b.zone === zoneFilter).map(b => {
          const active = byBuilding[b.id] ?? [];
          const has = active.length > 0;
          const z = zoneOf(b.zone)!;
          return (
            <button
              key={b.id}
              aria-label={`${b.name} 신고 ${active.length}건`}
              onClick={() => onBuildingTap(b, active)}
              className="absolute w-8 h-8 -ml-4 -mt-4 flex items-center justify-center press"
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
            >
              {zoneFilter === 'ALL' ? (
                <span className="relative inline-flex items-center justify-center">
                  {has && <span className="absolute w-5 h-5 rounded-full bg-danger animate-pulse-ring" />}
                  <span
                    className="relative rounded-full flex items-center justify-center font-extrabold text-white"
                    style={{
                      width: has ? 20 : 9, height: has ? 20 : 9,
                      background: has ? '#ef4444' : z.color,
                      border: '1.5px solid #fff', boxShadow: '0 1px 4px rgba(0,0,0,.3)', fontSize: 9, lineHeight: 1,
                    }}
                  >{has ? active.length : ''}</span>
                </span>
              ) : (
                <span
                  className="relative flex items-center gap-1 font-bold whitespace-nowrap bg-white rounded-full"
                  style={{
                    fontSize: 9, padding: '2px 6px 2px 4px',
                    color: has ? z.color : '#334155',
                    border: has ? `1.5px solid ${z.color}` : '1px solid rgba(0,0,0,.1)',
                    boxShadow: '0 1px 4px rgba(0,0,0,.15)',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: z.color }} />
                  {b.name}
                  {has && (
                    <span className="inline-flex items-center justify-center rounded-full text-white font-extrabold shrink-0 bg-danger"
                      style={{ width: 14, height: 14, fontSize: 8, border: '1.5px solid #fff' }}>{active.length}</span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 범례: 줄바꿈 허용 + 양끝 정렬 — 잘리는 항목 없이 한 줄에 맞춤 */}
      <div className="px-3 py-1.5 flex items-center justify-between flex-wrap gap-x-2 gap-y-0.5 border-t border-line/70">
        {ZONES.map(z => (
          <button key={z.id} onClick={() => onZoneFilter(zoneFilter === z.id ? 'ALL' : z.id)} className="press flex items-center gap-1 h-7 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: z.color }} />
            <span className="text-[11px] font-semibold" style={{ color: zoneFilter === z.id ? z.color : '#94a3b8' }}>{zoneShort(z.id)}</span>
          </button>
        ))}
        <span className="flex items-center gap-1 h-7 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-danger shrink-0" />
          <span className="text-[11px] font-semibold text-danger">진행 중</span>
        </span>
      </div>
      {zoneFilter === 'ALL' && (
        <p className="px-3 pb-2.5 text-[11.5px] text-ink-4">구역을 선택하면 건물 이름이 보여요 · 핀을 누르면 해당 건물 신고를 볼 수 있어요</p>
      )}
    </Card>
  );
}

// ── 건물 시트 (지도 핀 탭) ────────────────────────────────────────
export function BuildingSheet({ sel, onClose, onOpenReport, onAiReport, onManualReport }: {
  sel: { building: Building; reports: IssueReport[] } | null;
  onClose: () => void;
  onOpenReport?: (r: IssueReport) => void;
  onAiReport: (buildingId: string) => void;
  onManualReport: (buildingId: string) => void;
}) {
  const z = sel ? zoneOf(sel.building.zone) : undefined;
  return (
    <Sheet
      open={!!sel}
      onClose={onClose}
      title={sel?.building.name}
      footer={sel && (
        <div className="flex gap-2">
          <Button variant="ai" size="lg" className="flex-1" icon={<Camera size={18} />} onClick={() => onAiReport(sel.building.id)}>사진으로 신고</Button>
          <Button variant="outline" size="lg" className="flex-1" icon={<PenLine size={18} />} onClick={() => onManualReport(sel.building.id)}>직접 작성</Button>
        </div>
      )}
    >
      {sel && (
        <>
          <div className="flex items-center gap-2 mb-3 -mt-1">
            {z && <Badge color="#fff" bg={z.color} size="xs">{zoneShort(z.id)} · {z.adminName}</Badge>}
            <span className="text-xs text-ink-3 font-semibold">진행 중 신고 {sel.reports.length}건</span>
          </div>
          {sel.reports.length === 0 ? (
            <EmptyState icon={<Check size={26} />} title="진행 중인 신고가 없어요" desc="이 건물에서 문제를 발견했다면 바로 알려주세요" className="py-8" />
          ) : (
            <div className="space-y-2">
              {sel.reports.map((r, i) => (
                <ReportCard key={r.id} report={r} compact onClick={onOpenReport ? () => onOpenReport(r) : undefined} style={{ animationDelay: `${i * 40}ms` }} />
              ))}
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

// ── 건물 선택기 ───────────────────────────────────────────────────
export function BuildingPicker({ open, onClose, value, onSelect, allowOutdoor }: {
  open: boolean; onClose: () => void; value: string; onSelect: (buildingId: string) => void; allowOutdoor?: boolean;
}) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const groups = ZONES.map(z => ({
    zone: z,
    items: BUILDINGS.filter(b => b.zone === z.id && (!query || b.name.toLowerCase().includes(query) || b.nameEn.toLowerCase().includes(query))),
  })).filter(g => g.items.length > 0);

  const pick = (id: string) => { onSelect(id); setQ(''); onClose(); };

  return (
    <Sheet open={open} onClose={onClose} title="건물 선택">
      <div className="sticky top-0 bg-white pb-2 z-10">
        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-4" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="건물 이름 검색" className="pl-10" autoFocus />
        </div>
      </div>
      {allowOutdoor && !query && (
        <button onClick={() => pick('')} className={`press w-full flex items-center gap-3 px-3 h-12 rounded-xl text-left mb-1 ${value === '' ? 'bg-brand-50' : 'hover:bg-surface-2'}`}>
          <span className="w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center text-base">🌿</span>
          <span className="flex-1 text-[14.5px] font-bold text-ink">캠퍼스 외부 · 도로 · 야외</span>
          {value === '' && <Check size={18} className="text-brand-500" />}
        </button>
      )}
      {groups.length === 0 && <EmptyState title="검색 결과가 없어요" desc="다른 이름으로 검색해보세요" className="py-8" />}
      {groups.map(g => (
        <div key={g.zone.id} className="mb-2">
          <div className="flex items-center gap-1.5 px-1 py-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: g.zone.color }} />
            <span className="text-[11.5px] font-extrabold text-ink-3">{zoneShort(g.zone.id)} · {g.zone.adminName}</span>
          </div>
          {g.items.map(b => (
            <button key={b.id} onClick={() => pick(b.id)} className={`press w-full flex items-center gap-3 px-3 h-12 rounded-xl text-left ${value === b.id ? 'bg-brand-50' : 'hover:bg-surface-2'}`}>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-[11px] font-extrabold" style={{ background: g.zone.color }}>{g.zone.id}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-bold text-ink truncate">{b.name}</span>
                <span className="block text-[11px] text-ink-4 truncate">{b.nameEn}</span>
              </span>
              {value === b.id && <Check size={18} className="text-brand-500" />}
            </button>
          ))}
        </div>
      ))}
    </Sheet>
  );
}

/** 폼에서 쓰는 건물 선택 트리거 버튼 */
export function BuildingPickerButton({ value, onClick, locked, placeholder = '건물을 선택하세요', allowOutdoor }: {
  value: string; onClick: () => void; locked?: boolean; placeholder?: string; allowOutdoor?: boolean;
}) {
  const b = BUILDINGS.find(x => x.id === value);
  const z = b ? zoneOf(b.zone) : undefined;
  const label = b ? b.name : allowOutdoor && value === '' ? '캠퍼스 외부 · 도로 · 야외' : '';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press w-full h-12 px-3.5 rounded-xl border text-left flex items-center gap-2.5 bg-white transition ${label ? 'border-line-strong' : 'border-line'}`}
    >
      <MapPin size={18} className={label ? 'text-brand-500' : 'text-ink-4'} />
      <span className={`flex-1 min-w-0 truncate text-[15px] ${label ? 'text-ink font-semibold' : 'text-ink-4'}`}>{label || placeholder}</span>
      {z && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: z.color }} />}
      <span className="text-xs font-bold text-brand-500 shrink-0">{locked ? '수정' : '선택'}</span>
    </button>
  );
}

// ── GPS 건물 추천 ─────────────────────────────────────────────────
type GeoState =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'found'; fix: GeoFix; nearby: NearbyBuilding[] }
  | { kind: 'offcampus'; fix: GeoFix }
  | { kind: 'error'; message: string };

/**
 * 현재 위치로 가까운 건물을 추천하는 보조 UI. QR 없이 신고할 때 건물 선택을 한 번에 끝낸다.
 * - 권한이 이미 허용돼 있으면 마운트 시 자동 측위, 아니면 버튼을 눌러야 권한 팝업이 뜬다
 * - 실내 GPS는 오차가 크므로 "추천"일 뿐 — 적용은 사용자가 결정, 층·상세 위치는 직접 입력
 */
export function LocationSuggest({ value, onApply, onPickOther }: {
  value: string;
  onApply: (buildingId: string, fix: GeoFix) => void;
  onPickOther: () => void;
}) {
  const [st, setSt] = useState<GeoState>({ kind: 'idle' });

  const run = () => {
    setSt({ kind: 'locating' });
    locate().then(fix => {
      if (!isOnCampus(fix)) { setSt({ kind: 'offcampus', fix }); return; }
      setSt({ kind: 'found', fix, nearby: nearestBuildings(fix, 3) });
    }).catch(e => setSt({ kind: 'error', message: geoErrorMessage(e) }));
  };

  // 이미 허용된 사용자는 자동으로 — 처음 쓰는 사용자에게 갑자기 권한 팝업을 띄우지 않는다
  useEffect(() => {
    let alive = true;
    geoPermissionGranted().then(ok => { if (alive && ok) run(); });
    return () => { alive = false; };
  }, []);

  if (!geoSupported()) return null;

  if (st.kind === 'idle' || st.kind === 'locating') {
    const busy = st.kind === 'locating';
    return (
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="press w-full h-11 px-3.5 rounded-xl border border-dashed border-brand-200 bg-brand-50/60 text-brand-700 text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-80"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
        {busy ? '내 위치 확인 중…' : '내 위치로 가까운 건물 찾기'}
      </button>
    );
  }

  if (st.kind === 'error' || st.kind === 'offcampus') {
    return (
      <div className="rounded-xl bg-surface-2 px-3.5 py-2.5 flex items-start gap-2.5">
        <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-ink-2 leading-snug">
            {st.kind === 'offcampus' ? '캠퍼스 밖이거나 위치 오차가 커요. 건물을 직접 선택해 주세요' : st.message}
          </p>
          <div className="mt-1.5 flex gap-3">
            <button type="button" onClick={run} className="text-[12.5px] font-bold text-brand-500 flex items-center gap-1"><RotateCw size={12} /> 다시 시도</button>
            <button type="button" onClick={onPickOther} className="text-[12.5px] font-bold text-ink-3">직접 선택</button>
          </div>
        </div>
      </div>
    );
  }

  // found
  const [top, ...rest] = st.nearby;
  const applied = value === top.building.id;
  const wide = st.fix.accuracy > 60;
  return (
    <div className="rounded-xl2 border border-brand-100 bg-brand-50/70 px-3.5 py-3 animate-fade-up">
      <div className="flex items-center gap-2.5">
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${applied ? 'bg-brand-500 text-white' : 'bg-white text-brand-500'}`}>
          {applied ? <Check size={18} /> : <LocateFixed size={18} />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-brand-700/70">{applied ? 'GPS로 선택됨' : '현재 위치 기준'}</p>
          <p className="text-[14px] font-extrabold text-ink truncate">
            {top.building.name} <span className="font-semibold text-ink-3">· {fmtDistance(top.distance)}</span>
          </p>
        </div>
        {!applied && (
          <Button size="sm" onClick={() => onApply(top.building.id, st.fix)}>이 건물로</Button>
        )}
      </div>
      {(wide || top.approx) && (
        <p className="mt-2 text-[11.5px] text-ink-4 leading-snug">
          {wide ? `위치 오차 ±${st.fix.accuracy}m — ` : ''}{top.approx ? '이 건물 좌표는 추정값이에요. ' : ''}아래 다른 건물도 확인해 보세요
        </p>
      )}
      {rest.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 items-center">
          <span className="text-[11px] font-bold text-ink-4">근처:</span>
          {rest.map(n => (
            <Chip key={n.building.id} active={value === n.building.id} onClick={() => onApply(n.building.id, st.fix)}>
              {n.building.name} <span className="opacity-60">{fmtDistance(n.distance)}</span>
            </Chip>
          ))}
          <button type="button" onClick={onPickOther} className="text-[12px] font-bold text-brand-500 px-1">다른 건물</button>
        </div>
      )}
    </div>
  );
}

// ── 단계 표시 ─────────────────────────────────────────────────────
export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="px-4 pt-3 pb-1">
      <div className="flex gap-1.5">
        {steps.map((_, i) => (
          <span key={i} className="h-1 flex-1 rounded-full transition-colors" style={{ background: i <= current ? BRAND : '#e6eaf2' }} />
        ))}
      </div>
      <div className="flex justify-between mt-1.5">
        {steps.map((s, i) => (
          <span key={s} className={`text-[11px] ${i === current ? 'font-extrabold text-brand-500' : 'font-semibold text-ink-4'}`}>{i + 1}. {s}</span>
        ))}
      </div>
    </div>
  );
}

// ── 분류 / 부서 / 긴급도 선택 ─────────────────────────────────────
export function CategoryChips({ value, onChange }: { value: IssueCategory | ''; onChange: (c: IssueCategory) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map(c => (
        <Chip key={c.id} active={value === c.id} onClick={() => onChange(c.id as IssueCategory)} color={BRAND} icon={<span className="text-sm leading-none">{c.icon}</span>}>{c.id}</Chip>
      ))}
    </div>
  );
}

export function DepartmentGrid({ value, onChange }: { value: DepartmentId | ''; onChange: (d: DepartmentId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {DEPARTMENTS.map(d => {
        const on = value === d.id;
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onChange(d.id)}
            className={`press text-left rounded-xl2 border p-3 min-h-[72px] bg-white transition ${on ? 'border-transparent' : 'border-line'}`}
            style={on ? { boxShadow: `0 0 0 2px ${d.color}`, background: d.color + '0d' } : undefined}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg leading-none">{d.icon}</span>
              <span className="text-[13.5px] font-extrabold" style={{ color: on ? d.color : '#0f172a' }}>{d.name}</span>
            </div>
            <p className="text-[11.5px] text-ink-3 mt-1 leading-snug">{d.desc}</p>
          </button>
        );
      })}
    </div>
  );
}

export function HazardChips({ hazards }: { hazards: string[] }) {
  if (hazards.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {hazards.map(h => (
        <Badge key={h} color="#b45309" bg="#fef3c7" icon={<AlertTriangle size={11} />}>{h}</Badge>
      ))}
    </div>
  );
}

// ── AI 확신도 ─────────────────────────────────────────────────────
export function ConfidenceMeter({ confidence, offline, notFacility }: { confidence: number; offline: boolean; notFacility: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, confidence)) * 100);
  const low = pct < 60;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink-2"><Sparkles size={13} className="text-ai-from" />AI 확신도</span>
        <span className={`text-[13px] font-extrabold ${low ? 'text-warn' : 'ai-text'}`}>{pct}%</span>
      </div>
      <div className="h-2 rounded-full bg-surface-3 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${low ? 'bg-warn' : 'ai-gradient'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 space-y-1.5">
        {offline && (
          <p className="flex items-start gap-1.5 text-[12px] text-ink-3 bg-surface-3 rounded-lg px-2.5 py-2">
            <span className="shrink-0 mt-px">ⓘ</span>AI 미연결 — 메모 기반 추정값입니다. 내용을 직접 확인해주세요.
          </p>
        )}
        {!offline && low && (
          <p className="flex items-start gap-1.5 text-[12px] text-warn bg-amber-50 rounded-lg px-2.5 py-2">
            <AlertTriangle size={13} className="shrink-0 mt-0.5" />사진이 흐리거나 판단이 어려워요. 내용을 확인해주세요.
          </p>
        )}
        {notFacility && (
          <p className="flex items-start gap-1.5 text-[12px] text-danger bg-red-50 rounded-lg px-2.5 py-2">
            <AlertTriangle size={13} className="shrink-0 mt-0.5" />시설 문제로 보이지 않아요. 그래도 접수할 수 있어요.
          </p>
        )}
      </div>
    </div>
  );
}

// ── AI 추천 스트립 (직접 작성) ────────────────────────────────────
export function AiSuggestionStrip({ suggestion, onApply, onDismiss }: {
  suggestion: { category: IssueCategory; department: DepartmentId; priority: Priority };
  onApply: () => void; onDismiss: () => void;
}) {
  const d = DEPARTMENTS.find(x => x.id === suggestion.department);
  return (
    <div className="flex items-center gap-2.5 rounded-xl2 border border-ai-from/20 bg-ai-soft px-3 py-2.5 animate-fade-up">
      <AiBadge label="AI 추천" />
      <span className="flex-1 min-w-0 text-[13px] font-bold text-ai-ink truncate">
        {d?.icon} {d?.name} · {suggestion.category} · {PRIORITY_LABEL[suggestion.priority]}
      </span>
      <Button size="sm" variant="ai" onClick={onApply}>적용</Button>
      <button onClick={onDismiss} aria-label="닫기" className="press w-8 h-8 -mr-1 rounded-full flex items-center justify-center text-ink-4"><X size={16} /></button>
    </div>
  );
}

// ── 중복 신고 시트 ────────────────────────────────────────────────
export function DuplicateSheet({ matches, open, onClose, onMerge, onNew, busy }: {
  matches: DuplicateMatch[]; open: boolean; onClose: () => void;
  onMerge: (m: DuplicateMatch) => void; onNew: () => void; busy?: boolean;
}) {
  const [selId, setSelId] = useState<string | null>(null);
  const sel = matches.find(m => m.report.id === selId) ?? matches[0];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="비슷한 신고가 이미 있어요"
      footer={(
        <div className="space-y-2">
          <Button variant="ai" size="lg" full loading={busy} icon={<Users size={18} />} onClick={() => sel && onMerge(sel)}>
            같은 문제예요 · 저도 겪었어요
          </Button>
          <Button variant="outline" size="lg" full disabled={busy} onClick={onNew}>다른 문제예요 · 새로 접수</Button>
        </div>
      )}
    >
      <p className="text-[13px] text-ink-3 -mt-1 mb-3 leading-relaxed">같은 문제라면 기존 신고에 합쳐져 더 빨리 처리돼요. 해당하는 신고를 선택해주세요.</p>
      <div className="space-y-2">
        {matches.map((m, i) => {
          const on = sel?.report.id === m.report.id;
          const r = m.report;
          return (
            <button
              key={r.id}
              onClick={() => setSelId(r.id)}
              className={`press w-full text-left rounded-xl2 border p-3.5 bg-white animate-fade-up ${on ? 'border-transparent ring-2 ring-ai-from/60' : 'border-line'}`}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex gap-3">
                {r.imageUrl ? (
                  <img src={r.imageUrl} alt="" className="w-14 h-14 rounded-xl object-cover bg-surface-3 shrink-0" />
                ) : (
                  <span className="w-14 h-14 rounded-xl bg-surface-3 flex items-center justify-center text-xl shrink-0">{CATEGORIES.find(c => c.id === r.category)?.icon}</span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14.5px] font-bold text-ink truncate">{r.title}</p>
                    <span className="shrink-0 text-[12px] font-extrabold ai-text">{Math.round(m.score * 100)}% 유사</span>
                  </div>
                  <p className="text-xs text-ink-3 truncate mt-0.5">{placeLabel(r)}</p>
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                    <StatusBadge status={r.status} size="xs" />
                    <DupPill count={r.duplicateCount} />
                    <span className="text-[11px] text-ink-4 font-semibold">{relativeTime(r.reportedAt)}</span>
                  </div>
                  <p className="text-[11.5px] text-ai-ink mt-1.5">{m.reason}</p>
                </div>
                <span className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${on ? 'border-ai-from bg-ai-from text-white' : 'border-line-strong'}`}>
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

// ── 접수 완료 화면 ────────────────────────────────────────────────
export function SuccessScreen({ variant, report, mergedCount, onMyReports, onHome }: {
  variant: 'new' | 'merged';
  report: IssueReport;
  mergedCount?: number;
  onMyReports: () => void;
  onHome: () => void;
}) {
  const dept = DEPARTMENTS.find(d => d.id === report.department);
  const z = zoneOf(report.zone);
  const deptLabel = dept?.id === 'env' && z ? z.adminName : dept?.name ?? '';
  const merged = variant === 'merged';
  return (
    <div className="app-container flex flex-col min-h-screen">
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center pt-10">
        <div className="relative w-24 h-24 flex items-center justify-center mb-6 animate-fade-up">
          <span className={`absolute inset-0 rounded-full animate-pulse-ring ${merged ? 'bg-ai-from/30' : 'bg-ok/30'}`} />
          <span className={`relative w-20 h-20 rounded-full flex items-center justify-center text-white shadow-float ${merged ? 'ai-gradient' : 'bg-ok'}`}>
            {merged ? <Users size={36} /> : <Check size={40} strokeWidth={3} />}
          </span>
        </div>
        <h2 className="text-[22px] font-extrabold text-ink tracking-tight animate-fade-up" style={{ animationDelay: '60ms' }}>
          {merged ? '기존 신고에 합쳐졌어요' : '신고가 접수되었어요'}
        </h2>
        <p className="mt-2 text-[14px] text-ink-3 leading-relaxed animate-fade-up" style={{ animationDelay: '120ms' }}>
          {merged
            ? <>현재 <b className="text-ai-ink">{mergedCount ?? 1}명</b>이 같은 문제를 신고했어요.<br />처리 결과를 함께 알려드릴게요.</>
            : <>담당 팀에 자동으로 전달됐어요.<br />처리 상태가 바뀌면 알려드릴게요.</>}
        </p>

        <Card className="w-full mt-7 text-left animate-fade-up" style={{ animationDelay: '180ms' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold text-ink-4 tracking-wide">{merged ? '합쳐진 신고' : '접수 번호'}</span>
            <span className="text-[12px] font-extrabold text-ink-2 font-mono">{report.id}</span>
          </div>
          <p className="mt-2 text-[15px] font-bold text-ink">{report.title}</p>
          <p className="mt-0.5 text-xs text-ink-3">{placeLabel(report)}</p>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {dept && <Badge color="#fff" bg={dept.color} icon={<span className="leading-none">{dept.icon}</span>}>담당: {deptLabel}</Badge>}
            <Badge color="#334155" bg="#eef2f8">예상 1차 응답 {expectedResponse(report.department, report.priority)}</Badge>
          </div>
        </Card>
      </div>
      <div className="px-4 pb-4 safe-bottom space-y-2 animate-fade-up" style={{ animationDelay: '240ms' }}>
        <Button size="lg" full onClick={onMyReports} icon={<ChevronRight size={18} />}>내 신고 보기</Button>
        <Button size="lg" full variant="secondary" onClick={onHome}>홈으로</Button>
      </div>
    </div>
  );
}
