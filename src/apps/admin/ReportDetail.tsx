import { useState } from 'react';
import { FileText, Send, ChevronRight, MessageSquare, CircleCheck, Sparkles } from 'lucide-react';
import {
  TopBar, Card, SectionTitle, Badge, StatusBadge, PriorityBadge, AiBadge, StatusTimeline, Segmented, Button, Sheet, Textarea, Input,
} from '../../components/ui';
import { CATEGORIES, DEPARTMENTS, STATUS_CONFIG, PRIORITY_COLORS } from '../../data/campus';
import type { IssueReport, IssueStatus, Priority } from '../../data/types';
import { AiAnalysisCard, InfoGrid, ReportImage, Section, SourceBadge, DupPill, AgePill, ZoneBadge } from './shared';
import { SOURCE_LABEL, fmtDateTime } from './utils';
import { ADMIN_COLOR } from './accounts';
import { draftReply, draftCompletionNote, REPLY_INTENTS, type ReplyIntent } from '../../ai';
import { toast } from '../../lib/notify';

const PRIORITY_OPTS: { id: Priority; label: string }[] = [
  { id: 'low', label: '낮음' }, { id: 'medium', label: '보통' }, { id: 'high', label: '긴급' },
];

export default function ReportDetail({
  report, color = ADMIN_COLOR, onBack, onStatus, onPriority, onComment, onDoc, commentPlaceholder = '처리 내용이나 답변을 입력하세요',
}: {
  report: IssueReport;
  color?: string;
  onBack: () => void;
  onStatus: (s: IssueStatus) => void;
  onPriority: (p: Priority) => void;
  onComment: (text: string) => void;
  onDoc: () => void;
  commentPlaceholder?: string;
}) {
  const r = report;
  const [reply, setReply] = useState('');
  const [confirm, setConfirm] = useState<IssueStatus | null>(null);
  const [doneNote, setDoneNote] = useState('');
  const [replyBusy, setReplyBusy] = useState<ReplyIntent | null>(null);
  const [noteBusy, setNoteBusy] = useState(false);
  const cat = CATEGORIES.find(c => c.id === r.category);

  const runReplyDraft = async (intent: ReplyIntent) => {
    setReplyBusy(intent);
    try {
      const d = await draftReply(r, intent, reply.trim() || undefined);
      setReply(d.text);
      toast({ title: d.model.startsWith('offline') ? '템플릿 답변을 넣었어요' : 'AI가 답변 초안을 썼어요', body: '확인·수정 후 전송하세요', tone: d.model.startsWith('offline') ? 'info' : 'ai' });
    } finally {
      setReplyBusy(null);
    }
  };
  const runNoteDraft = async () => {
    if (!confirm) return;
    setNoteBusy(true);
    try {
      const d = await draftCompletionNote(r, confirm, doneNote.trim() || undefined);
      setDoneNote(d.text);
    } finally {
      setNoteBusy(false);
    }
  };
  const dept = DEPARTMENTS.find(d => d.id === r.department);

  const requestStatus = (s: IssueStatus) => {
    if (s === r.status) return;
    if (s === '완료' || s === '보류') { setConfirm(s); return; }
    onStatus(s);
  };
  const applyConfirm = () => {
    if (!confirm) return;
    if (doneNote.trim()) onComment(doneNote.trim());
    onStatus(confirm);
    setConfirm(null);
    setDoneNote('');
  };
  const send = () => {
    if (!reply.trim()) return;
    onComment(reply.trim());
    setReply('');
  };

  return (
    <div className="pb-10">
      <TopBar
        title="신고 상세"
        subtitle={`${r.id} · ${SOURCE_LABEL[r.source ?? 'manual']}`}
        onBack={onBack}
        right={<StatusBadge status={r.status} />}
        className="no-print"
      />

      <div className="mx-auto max-w-[1100px] md:grid md:grid-cols-[1fr_400px] md:gap-6 md:items-start">
        <div>
          <Section className="pt-4 space-y-3">
            <ReportImage report={r} />

            <Card className="animate-fade-up" style={{ animationDelay: '40ms' }}>
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: (cat?.color ?? '#64748b') + '14' }}>{cat?.icon}</span>
                <div className="flex-1 min-w-0">
                  <h2 className="text-[17px] font-extrabold text-ink leading-snug">{r.title}</h2>
                  <p className="text-[12.5px] text-ink-3 mt-0.5">{r.buildingName}{r.floor ? ` ${r.floor}` : ''}{r.location ? ` · ${r.location}` : ''}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <PriorityBadge priority={r.priority} />
                <ZoneBadge zone={r.zone} size="sm" />
                {dept && <Badge color={dept.color} bg={dept.color + '18'}>{dept.icon} {dept.name}</Badge>}
                <SourceBadge source={r.source} size="sm" />
                <DupPill count={r.duplicateCount} size="sm" />
                <AgePill iso={r.reportedAt} size="sm" />
                {r.aiAnalysis && <AiBadge size="sm" />}
              </div>
              {r.description && (
                <p className="mt-3 text-[14px] text-ink-2 leading-relaxed bg-surface-2 rounded-xl p-3.5 whitespace-pre-wrap">{r.description}</p>
              )}
              {r.duplicateCount ? (
                <p className="mt-2 text-[12px] font-bold text-orange-700 bg-orange-50 rounded-xl px-3 py-2">
                  같은 문제를 겪은 사용자 {r.duplicateCount}명이 추가로 신고했습니다
                </p>
              ) : null}
            </Card>

            <Card className="animate-fade-up" style={{ animationDelay: '80ms' }}>
              <StatusTimeline report={r} color={color} />
            </Card>

            {r.aiAnalysis && <AiAnalysisCard analysis={r.aiAnalysis} className="animate-fade-up" />}

            <Card className="animate-fade-up" style={{ animationDelay: '120ms' }}>
              <InfoGrid rows={[
                { label: '건물', value: r.buildingName },
                { label: '위치', value: `${r.floor ? r.floor + ' ' : ''}${r.location || '-'}` },
                { label: '분류', value: `${cat?.icon ?? ''} ${r.category}` },
                { label: '담당 부서', value: dept ? `${dept.icon} ${dept.name}` : '-' },
                { label: '신고자', value: r.reportedBy },
                { label: '접수 경로', value: SOURCE_LABEL[r.source ?? 'manual'] },
                { label: '위치 근거', value: r.source === 'qr' ? 'QR 스티커' : r.geo ? `GPS 추천 (±${r.geo.accuracy}m)` : '직접 선택' },
                { label: '접수', value: fmtDateTime(r.reportedAt) },
                { label: '업데이트', value: fmtDateTime(r.updatedAt) },
                ...(r.midStatus ? [{ label: '1차 검토', value: `${r.midStatus}${r.midManagerName ? ` · ${r.midManagerName}` : ''}` }] : []),
                ...(r.resolvedAt ? [{ label: '완료', value: fmtDateTime(r.resolvedAt) }] : []),
              ]} />
              {r.midStatus === '반려' && r.midManagerNote && (
                <p className="mt-3 text-[13px] text-danger bg-red-50 rounded-xl px-3 py-2"><b>반려 사유</b> · {r.midManagerNote}</p>
              )}
            </Card>
          </Section>
        </div>

        <div>
          <Section className="pt-4 md:pt-4 space-y-3">
            {/* 공문 */}
            <button onClick={onDoc} className="press w-full rounded-xl2 p-4 flex items-center gap-3 text-left border animate-fade-up" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', animationDelay: '60ms' }}>
              <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: color }}><FileText size={18} /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-extrabold" style={{ color }}>공문 작성 · 시설보수신청서</span>
                <span className="block text-xs text-ink-3 mt-0.5 truncate">
                  {r.midStatus === '1차승인'
                    ? `발신: ${r.midManagerName ?? '중간관리자'}${r.midApprovedAt ? ` · ${new Date(r.midApprovedAt).toLocaleDateString('ko-KR')}` : ''}`
                    : 'AI 초안으로 빠르게 작성하고 인쇄·다운로드'}
                </span>
              </span>
              <ChevronRight size={18} className="text-ink-4" />
            </button>

            {/* 긴급도 */}
            <Card className="animate-fade-up" style={{ animationDelay: '100ms' }}>
              <SectionTitle className="!px-0 !mb-2">긴급도</SectionTitle>
              <Segmented
                value={r.priority}
                onChange={onPriority}
                color={PRIORITY_COLORS[r.priority]}
                options={PRIORITY_OPTS}
              />
              <p className="text-[11.5px] text-ink-4 mt-2">긴급도는 처리 큐 정렬과 건물 위험도 점수에 반영됩니다.</p>
            </Card>

            {/* 상태 */}
            <Card className="animate-fade-up" style={{ animationDelay: '140ms' }}>
              <SectionTitle className="!px-0 !mb-2">처리 상태</SectionTitle>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(STATUS_CONFIG) as IssueStatus[]).map(s => {
                  const c = STATUS_CONFIG[s];
                  const on = r.status === s;
                  return (
                    <button
                      key={s}
                      onClick={() => requestStatus(s)}
                      aria-pressed={on}
                      className="press h-12 rounded-xl text-[14px] font-bold border-2 flex items-center justify-center gap-1.5 transition"
                      style={on ? { borderColor: c.color, background: c.bg, color: c.color } : { borderColor: '#e6eaf2', background: '#fff', color: '#64748b' }}
                    >
                      {on && <CircleCheck size={15} />}{s}
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* 메시지 */}
            <Card className="animate-fade-up" style={{ animationDelay: '180ms' }}>
              <SectionTitle className="!px-0 !mb-2">
                <span className="inline-flex items-center gap-1.5"><MessageSquare size={15} /> 메시지 <span className="text-ink-4 text-[13px]">{r.comments.length}</span></span>
              </SectionTitle>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {r.comments.length === 0 ? (
                  <p className="text-[12.5px] text-ink-4 text-center py-5">아직 메시지가 없습니다</p>
                ) : r.comments.map(c => {
                  const mine = c.role === 'admin';
                  return (
                    <div key={c.id} className={`rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${mine ? 'bg-surface-2 border border-line' : 'bg-white border border-line'}`}
                      style={mine ? { background: color + '0d', borderColor: color + '33' } : undefined}>
                      <div className="flex justify-between gap-2 mb-0.5">
                        <span className="text-[12px] font-extrabold" style={{ color: mine ? color : '#64748b' }}>{c.author}</span>
                        <span className="text-[11px] text-ink-4">{fmtDateTime(c.createdAt)}</span>
                      </div>
                      <p className="text-ink-2 whitespace-pre-wrap">{c.text}</p>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold ai-text mr-0.5"><Sparkles size={12} /> AI 답변</span>
                {REPLY_INTENTS.map(i => (
                  <button key={i.id} onClick={() => runReplyDraft(i.id)} disabled={replyBusy !== null}
                    className={`press h-11 px-3.5 rounded-full text-[12.5px] font-bold border transition ${replyBusy === i.id ? 'ai-gradient text-white border-transparent' : 'bg-ai-soft text-ai-ink border-ai-from/20'} disabled:opacity-60`}>
                    {replyBusy === i.id ? '작성 중' : i.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <Input value={reply} onChange={e => setReply(e.target.value)} placeholder={commentPlaceholder} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) send(); }} className="h-11" />
                <Button onClick={send} disabled={!reply.trim()} color={color} icon={<Send size={15} />} aria-label="전송">전송</Button>
              </div>
              <p className="text-[11px] text-ink-4 mt-1.5">메모를 먼저 적고 AI 답변을 누르면 그 내용을 반영해 정중한 문장으로 다듬어 줍니다.</p>
            </Card>
          </Section>
        </div>
      </div>

      <Sheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === '완료' ? '처리 완료로 변경' : '보류로 변경'}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" full onClick={() => setConfirm(null)}>취소</Button>
            <Button full color={confirm === '완료' ? ADMIN_COLOR : '#dc2626'} onClick={applyConfirm}>{confirm === '완료' ? '완료 처리' : '보류 처리'}</Button>
          </div>
        }
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">
          {confirm === '완료'
            ? '신고자에게 완료 알림이 표시되고 완료 시각이 기록됩니다. 처리 내용을 남기면 메시지로 함께 전달됩니다.'
            : '보류 사유를 남겨 주세요. 신고자가 진행 상황을 확인할 수 있습니다.'}
        </p>
        <Textarea className="mt-3" value={doneNote} onChange={e => setDoneNote(e.target.value)} placeholder={confirm === '완료' ? '예) 배관 교체 완료, 누수 재발 여부 1주 모니터링' : '예) 부품 입고 대기 중 (예상 3일)'} />
        <Button variant="ai" size="sm" className="mt-2" loading={noteBusy} icon={<Sparkles size={14} />} onClick={runNoteDraft}>
          {noteBusy ? '작성 중' : doneNote.trim() ? 'AI로 안내문 다듬기' : confirm === '완료' ? 'AI 완료 안내문 작성' : 'AI 보류 안내문 작성'}
        </Button>
      </Sheet>
    </div>
  );
}
