import type { CSSProperties, ReactNode } from 'react';
import { Camera, QrCode, Users, Clock, Sparkles, TriangleAlert, Image as ImageIcon, RotateCcw } from 'lucide-react';
import { CATEGORIES, DEPARTMENTS, ZONES } from '../../data/campus';
import type { AiAnalysis, IssueReport } from '../../data/types';
import { Badge, StatusBadge, PriorityBadge, AiBadge, Card } from '../../components/ui';
import { ageDays, ageLabel, fmtDateTime } from './utils';

// ── 소형 표식 ────────────────────────────────────────────────────
export function SourceBadge({ source, size = 'xs' }: { source?: IssueReport['source']; size?: 'xs' | 'sm' }) {
  if (source === 'ai') return <Badge size={size} color="#4c1d95" bg="#f3f0ff" icon={<Camera size={11} />}>AI</Badge>;
  if (source === 'qr') return <Badge size={size} color="#0f766e" bg="#ccfbf1" icon={<QrCode size={11} />}>QR</Badge>;
  return null;
}

export function DupPill({ count, size = 'xs' }: { count?: number; size?: 'xs' | 'sm' }) {
  if (!count) return null;
  return <Badge size={size} color="#9a3412" bg="#ffedd5" icon={<Users size={11} />}>{count}</Badge>;
}

export function AgePill({ iso, size = 'xs' }: { iso: string; size?: 'xs' | 'sm' }) {
  const days = ageDays(iso);
  const hot = days >= 7;
  return (
    <Badge size={size} color={hot ? '#b91c1c' : '#64748b'} bg={hot ? '#fee2e2' : '#f1f5f9'} icon={<Clock size={11} />}>
      {ageLabel(iso)}
    </Badge>
  );
}

export function ZoneBadge({ zone, size = 'xs' }: { zone: IssueReport['zone']; size?: 'xs' | 'sm' }) {
  const z = ZONES.find(x => x.id === zone);
  if (!z) return null;
  return <Badge size={size} color="#fff" bg={z.color}>{z.id}구역</Badge>;
}

export function DeptBadge({ dept, size = 'xs' }: { dept: IssueReport['department']; size?: 'xs' | 'sm' }) {
  const d = DEPARTMENTS.find(x => x.id === dept);
  if (!d) return null;
  return <Badge size={size} color={d.color} bg={d.color + '18'}>{d.icon} {d.name}</Badge>;
}

/** 썸네일: 사진이 있으면 사진, 없으면 분류 아이콘 타일 */
export function ReportThumb({ report, size = 56, radius = 14 }: { report: IssueReport; size?: number; radius?: number }) {
  const cat = CATEGORIES.find(c => c.id === report.category);
  if (report.imageUrl) {
    return (
      <img
        src={report.imageUrl}
        alt=""
        className="shrink-0 object-cover bg-surface-3"
        style={{ width: size, height: size, borderRadius: radius }}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className="shrink-0 flex items-center justify-center"
      style={{ width: size, height: size, borderRadius: radius, background: (cat?.color ?? '#64748b') + '14', fontSize: size * 0.42 }}
      aria-hidden
    >
      {cat?.icon ?? '📋'}
    </span>
  );
}

// ── 신고 카드 (대시보드 큐 + 목록 공용) ─────────────────────────
export function ReportCard({
  report, onClick, showZone, showDept, style, className = '',
}: {
  report: IssueReport; onClick: () => void; showZone?: boolean; showDept?: boolean; style?: CSSProperties; className?: string;
}) {
  const r = report;
  return (
    <button
      onClick={onClick}
      className={`press w-full text-left bg-white border border-line rounded-xl2 shadow-card p-3.5 flex gap-3 ${className}`}
      style={style}
    >
      <ReportThumb report={r} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 flex-wrap">
          <PriorityBadge priority={r.priority} size="xs" />
          <StatusBadge status={r.status} size="xs" />
          {showZone && <ZoneBadge zone={r.zone} />}
          {showDept && r.department !== 'env' && <DeptBadge dept={r.department} />}
        </span>
        <span className="block mt-1.5 text-[14.5px] font-bold text-ink leading-snug line-clamp-2">{r.title}</span>
        <span className="block mt-0.5 text-xs text-ink-3 truncate">
          {r.buildingName}{r.floor ? ` ${r.floor}` : ''}{r.location ? ` · ${r.location}` : ''}
        </span>
        <span className="flex items-center gap-1.5 mt-2 flex-wrap">
          <AgePill iso={r.reportedAt} />
          <SourceBadge source={r.source} />
          <DupPill count={r.duplicateCount} />
          {r.aiAnalysis && <AiBadge />}
          {r.comments.length === 0 && r.status === '접수됨' && (
            <Badge size="xs" color="#b91c1c" bg="#fee2e2" icon={<TriangleAlert size={10} />}>미답변</Badge>
          )}
        </span>
      </span>
    </button>
  );
}

// ── AI 분석 카드 ─────────────────────────────────────────────────
export function AiAnalysisCard({ analysis, className = '' }: { analysis: AiAnalysis; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, analysis.confidence)) * 100);
  const low = analysis.confidence < 0.6;
  const barColor = low ? '#d97706' : pct >= 85 ? '#16a34a' : '#2563eb';
  const offline = analysis.model === 'offline-heuristic';
  return (
    <div
      className={`rounded-xl2 p-4 border ${className}`}
      style={{ background: 'linear-gradient(160deg, #f6f3ff 0%, #eef4ff 100%)', borderColor: '#ddd6fe' }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl ai-gradient text-white flex items-center justify-center"><Sparkles size={16} /></span>
          <span>
            <span className="block text-[14px] font-extrabold text-ai-ink">AI 사진 분석</span>
            <span className="block text-[11px] text-ink-3 font-semibold">{offline ? '규칙 기반 추정 (AI 미연결)' : analysis.model}</span>
          </span>
        </span>
        {low && <Badge size="xs" color="#b45309" bg="#fef3c7" icon={<TriangleAlert size={10} />}>확인 필요</Badge>}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[12px] font-bold">
          <span className="text-ink-2">신뢰도</span>
          <span style={{ color: barColor }}>{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 rounded-full bg-white/80 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
        </div>
      </div>

      {analysis.description && (
        <p className="mt-3 text-[13px] text-ink-2 leading-relaxed">{analysis.description}</p>
      )}

      {analysis.hazards.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {analysis.hazards.map(h => (
            <span key={h} className="inline-flex items-center gap-1 text-[12px] font-bold text-danger bg-white border border-red-100 rounded-full px-2.5 h-7">
              <TriangleAlert size={12} />{h}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-[11px] text-ink-4 font-semibold">
        <span>분석 {fmtDateTime(analysis.analyzedAt)}</span>
        <span>제안: {analysis.category} · {analysis.priority === 'high' ? '긴급' : analysis.priority === 'medium' ? '보통' : '낮음'}</span>
      </div>
    </div>
  );
}

// ── 정보 그리드 ─────────────────────────────────────────────────
export function InfoGrid({ rows, cols = 2 }: { rows: { label: string; value: ReactNode }[]; cols?: 1 | 2 }) {
  return (
    <dl className={`grid gap-x-4 gap-y-3 ${cols === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {rows.map(r => (
        <div key={r.label} className="min-w-0">
          <dt className="text-[11px] font-bold text-ink-4">{r.label}</dt>
          <dd className="mt-0.5 text-[13.5px] font-semibold text-ink break-words">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 사진 뷰어 (없으면 플레이스홀더 없이 null) */
export function ReportImage({ report }: { report: IssueReport }) {
  if (!report.imageUrl) return null;
  return (
    <Card padded={false} className="overflow-hidden animate-fade-up">
      <img src={report.imageUrl} alt="신고 사진" className="w-full object-cover" style={{ maxHeight: 280 }} />
      <div className="px-3.5 py-2 flex items-center gap-1.5 text-[11.5px] text-ink-3 font-semibold">
        <ImageIcon size={13} /> 신고자 첨부 사진
      </div>
    </Card>
  );
}

/** 섹션 레이아웃 — 16px 거터 + 8pt 간격 */
export function Section({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <section className={`px-4 ${className}`} style={style}>{children}</section>;
}

/** AI 초안 표시줄 — 초안 출처(AI/템플릿) + "다시 작성" */
export function DraftMark({ model, loading, onRedo, label = 'AI 초안', hint = '검토 후 사용하세요' }: { model: string; loading?: boolean; onRedo?: () => void; label?: string; hint?: string }) {
  const offline = model.startsWith('offline');
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {offline ? <Badge color="#64748b" bg="#f1f5f9">템플릿 초안</Badge> : <AiBadge label={label} size="sm" />}
      <span className="text-[11.5px] text-ink-3 font-semibold">{offline ? 'AI 미연결 — 규칙 기반 문구' : hint}</span>
      {onRedo && (
        <button onClick={onRedo} disabled={loading} aria-label="다시 작성" className="press ml-auto inline-flex items-center gap-1 h-10 px-3 rounded-full text-[12px] font-bold text-ink-2 bg-surface-3 disabled:opacity-50">
          <RotateCcw size={12} className={loading ? 'animate-spin' : ''} /> 다시 작성
        </button>
      )}
    </div>
  );
}
