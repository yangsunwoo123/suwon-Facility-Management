import { MessageCircle, Sparkles } from 'lucide-react';
import { AiBadge, Badge, Card, MidStatusBadge, PriorityBadge, StatusBadge, StatusTimeline, TopBar } from '../../components/ui';
import { CATEGORIES, DEPARTMENTS } from '../../data/campus';
import type { IssueReport } from '../../data/types';
import { DupPill, InfoRow, SourceTag } from './components';
import { fmtDateTime, relativeTime, zoneOf } from './utils';

export default function ReportDetailScreen({ report: r, userName, onBack }: { report: IssueReport; userName: string; onBack: () => void }) {
  const cat = CATEGORIES.find(c => c.id === r.category);
  const dept = DEPARTMENTS.find(d => d.id === r.department);
  const zone = zoneOf(r.zone);
  const rejected = r.midStatus === '반려';
  const ai = r.aiAnalysis;

  return (
    <div className="app-container min-h-screen pb-8">
      <TopBar title="신고 상세" subtitle={r.id} onBack={onBack} />

      {r.imageUrl && (
        <div className="px-4 pt-4 animate-fade-up">
          <img src={r.imageUrl} alt="신고 사진" className="w-full max-h-[260px] object-cover rounded-xl2 bg-surface-3 shadow-card" />
        </div>
      )}

      <div className="px-4 pt-4 space-y-3">
        <Card className="animate-fade-up" style={{ animationDelay: '40ms' }}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatusBadge status={r.status} />
            <PriorityBadge priority={r.priority} />
            {r.midStatus && <MidStatusBadge status={r.midStatus} />}
            <SourceTag source={r.source} />
          </div>
          <h2 className="mt-2.5 text-[19px] font-extrabold text-ink tracking-tight leading-snug">{r.title}</h2>
          <p className="mt-1 text-xs text-ink-4 font-semibold">{cat?.icon} {r.category} · {relativeTime(r.reportedAt)} 접수</p>
          {r.description && <p className="mt-3 text-[14px] text-ink-2 leading-relaxed whitespace-pre-wrap">{r.description}</p>}
          {r.duplicateCount ? (
            <div className="mt-3 flex items-center gap-2">
              <DupPill count={r.duplicateCount} size="sm" />
              <span className="text-xs text-ink-3">같은 문제를 겪는 분들이 더 있어요</span>
            </div>
          ) : null}
        </Card>

        <Card className="animate-fade-up" style={{ animationDelay: '80ms' }}>
          <p className="text-[12.5px] font-bold text-ink-3 mb-4">진행 상황</p>
          <StatusTimeline report={r} />
          {rejected && (
            <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-3">
              <p className="text-[12.5px] font-extrabold text-danger">1차 검토에서 반려되었어요</p>
              {r.midManagerNote && <p className="mt-1 text-[13px] text-ink-2 leading-relaxed">{r.midManagerNote}</p>}
              {r.midManagerName && <p className="mt-1.5 text-[11px] text-ink-4">{r.midManagerName}{r.midApprovedAt ? ` · ${fmtDateTime(r.midApprovedAt)}` : ''}</p>}
            </div>
          )}
          {!rejected && r.midManagerNote && (
            <p className="mt-3 text-[12.5px] text-ink-3 bg-surface-3 rounded-lg px-3 py-2">{r.midManagerName ? `${r.midManagerName}: ` : ''}{r.midManagerNote}</p>
          )}
        </Card>

        {ai && (
          <Card className="animate-fade-up border-ai-from/15" style={{ animationDelay: '120ms', background: 'linear-gradient(180deg, #faf8ff 0%, #ffffff 60%)' }}>
            <div className="flex items-center justify-between">
              <AiBadge size="sm" />
              <span className="text-[12px] font-extrabold ai-text">확신도 {Math.round(ai.confidence * 100)}%</span>
            </div>
            <div className="mt-2.5 h-1.5 rounded-full bg-surface-3 overflow-hidden">
              <div className="h-full ai-gradient rounded-full" style={{ width: `${Math.round(ai.confidence * 100)}%` }} />
            </div>
            {ai.hazards.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {ai.hazards.map(h => <Badge key={h} color="#b45309" bg="#fef3c7">⚠ {h}</Badge>)}
              </div>
            )}
            <p className="mt-3 text-[11.5px] text-ink-4 flex items-center gap-1">
              <Sparkles size={11} />{ai.model === 'offline-heuristic' ? '규칙 기반 추정 (AI 미연결)' : ai.model} · {fmtDateTime(ai.analyzedAt)}
            </p>
          </Card>
        )}

        <Card padded={false} className="px-4 py-1.5 animate-fade-up" style={{ animationDelay: '160ms' }}>
          <InfoRow label="건물">
            {r.buildingName}{zone && <span className="ml-1.5 text-xs font-semibold" style={{ color: zone.color }}>· {zone.adminName}</span>}
            {r.geo && <span className="ml-1.5 text-[11px] font-bold text-ink-4">· GPS ±{r.geo.accuracy}m</span>}
          </InfoRow>
          {r.floor && <InfoRow label="층">{r.floor}</InfoRow>}
          {r.location && <InfoRow label="상세 위치">{r.location}</InfoRow>}
          <InfoRow label="분류">{cat?.icon} {r.category}</InfoRow>
          <InfoRow label="담당 부서">{dept ? `${dept.icon} ${dept.name}` : '-'}</InfoRow>
          <InfoRow label="접수일">{new Date(r.reportedAt).toLocaleString('ko-KR')}</InfoRow>
          <InfoRow label="신고자">{r.reportedBy}{r.reportedBy === userName && <span className="ml-1 text-xs text-brand-500 font-bold">(나)</span>}</InfoRow>
        </Card>

        <div className="animate-fade-up" style={{ animationDelay: '200ms' }}>
          <p className="text-[12.5px] font-bold text-ink-3 px-1 mb-2 flex items-center gap-1"><MessageCircle size={13} /> 답변 · 소통 {r.comments.length > 0 && `(${r.comments.length})`}</p>
          {r.comments.length === 0 ? (
            <Card className="text-center py-5"><p className="text-[13px] text-ink-3">아직 답변이 없어요. 처리 중 소식이 오면 여기에 표시돼요.</p></Card>
          ) : (
            <div className="space-y-2.5">
              {r.comments.map((c, i) => {
                const mine = c.role === 'user';
                return (
                  <div key={c.id} className={`flex ${mine ? 'justify-end' : 'justify-start'} animate-fade-up`} style={{ animationDelay: `${220 + i * 40}ms` }}>
                    <div className={`max-w-[85%] rounded-xl2 px-3.5 py-2.5 ${mine ? 'bg-brand-500 text-white rounded-br-md' : 'bg-white border border-line text-ink rounded-bl-md shadow-card'}`}>
                      <div className={`flex items-center gap-1.5 text-[11px] font-bold ${mine ? 'text-white/75' : 'text-ink-3'}`}>
                        {!mine && <Badge size="xs" color={c.role === 'developer' ? '#7c3aed' : '#0f9d58'} bg={c.role === 'developer' ? '#f3e8ff' : '#dcfce7'}>{c.role === 'developer' ? '개발팀' : '관리팀'}</Badge>}
                        {c.author} · {relativeTime(c.createdAt)}
                      </div>
                      <p className="mt-1 text-[13.5px] leading-relaxed whitespace-pre-wrap">{c.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
