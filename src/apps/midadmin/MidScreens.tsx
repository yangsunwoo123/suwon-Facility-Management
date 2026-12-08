import { useMemo, useState, type CSSProperties } from 'react';
import { LogOut, ClipboardCheck, ChevronRight, CircleCheck, X, FileText, MapPin, Bell, Sparkles, Search } from 'lucide-react';
import {
  TopBar, IconButton, SyncDot, Card, SectionTitle, Badge, MidStatusBadge, PriorityBadge, AiBadge, StatusBadge,
  Button, Sheet, Segmented, Textarea, EmptyState, StatusTimeline,
} from '../../components/ui';
import { CATEGORIES, DEPARTMENTS, ZONES } from '../../data/campus';
import type { IssueReport, MidApprovalStatus, ZoneId } from '../../data/types';
import { AiAnalysisCard, InfoGrid, ReportImage, ReportThumb, Section, AgePill, SourceBadge, DupPill, DraftMark } from '../admin/shared';
import { reviewReport, draftRejectReason, type ReviewOpinion } from '../../ai';
import { loadReports } from '../../data/store';
import { toast } from '../../lib/notify';
import { SOURCE_LABEL, fmtDateTime, sortByUrgency, sortByNewest } from '../admin/utils';
import { MID_COLOR, isPendingMid, type MidTab } from './shared';


const REC = {
  approve: { label: '승인 추천', color: '#059669', bg: '#ecfdf5' },
  reject: { label: '반려 추천', color: '#dc2626', bg: '#fef2f2' },
  check: { label: '현장 확인 필요', color: '#d97706', bg: '#fffbeb' },
} as const;
const QUICK_REASONS = ['사진·위치 정보가 불명확합니다', '이미 조치된 사항입니다', '중복 신고입니다', '학과 자체 처리 예정입니다', '시설 문제가 아닌 사항입니다'];


export function MidReportCard({ report, onClick, style, className = '' }: { report: IssueReport; onClick: () => void; style?: CSSProperties; className?: string }) {
  const r = report;
  return (
    <button onClick={onClick} className={`press w-full text-left bg-white border border-line rounded-xl2 shadow-card p-3.5 flex gap-3 ${className}`} style={style}>
      <ReportThumb report={r} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 flex-wrap">
          <MidStatusBadge status={r.midStatus ?? '검토중'} size="xs" />
          <PriorityBadge priority={r.priority} size="xs" />
          {r.midStatus === '1차승인' && <StatusBadge status={r.status} size="xs" />}
        </span>
        <span className="block mt-1.5 text-[14.5px] font-bold text-ink leading-snug line-clamp-2">{r.title}</span>
        <span className="block mt-0.5 text-xs text-ink-3 truncate">{r.buildingName}{r.floor ? ` ${r.floor}` : ''}{r.location ? ` · ${r.location}` : ''}</span>
        <span className="flex items-center gap-1.5 mt-2 flex-wrap">
          <AgePill iso={r.reportedAt} />
          <SourceBadge source={r.source} />
          <DupPill count={r.duplicateCount} />
          {r.aiAnalysis && <AiBadge />}
        </span>
      </span>
      <ChevronRight size={18} className="text-ink-4 self-center shrink-0" />
    </button>
  );
}

// ── 대시보드 ────────────────────────────────────────────────────
export function MidDashboard({
  reports, zone, name, title, tab, onTab, onOpen, onLogout,
}: {
  reports: IssueReport[]; zone: ZoneId; name: string; title: string;
  tab: MidTab; onTab: (t: MidTab) => void; onOpen: (r: IssueReport) => void; onLogout: () => void;
}) {
  const z = ZONES.find(x => x.id === zone);
  const pending = useMemo(() => sortByUrgency(reports.filter(isPendingMid)), [reports]);
  const approved = useMemo(() => sortByNewest(reports.filter(r => r.midStatus === '1차승인')), [reports]);
  const rejected = useMemo(() => sortByNewest(reports.filter(r => r.midStatus === '반려')), [reports]);
  const list = tab === '검토중' ? pending : tab === '1차승인' ? approved : rejected;
  const urgent = pending.filter(r => r.priority === 'high').length;
  const [logoutAsk, setLogoutAsk] = useState(false);

  return (
    <div className="pb-10 min-h-screen">
      <div className="relative text-white rounded-b-[32px] overflow-hidden sheen" style={{ background: 'radial-gradient(120% 90% at 100% 0%, rgba(255,255,255,.22), transparent 55%), linear-gradient(135deg, #8b5cf6 0%, #4c1d95 100%)', boxShadow: '0 24px 48px -24px rgba(76,29,149,.55)' }}>
        <div className="absolute -right-12 -top-14 w-52 h-52 rounded-full bg-white/10 blur-sm animate-float" />
        <div className="absolute right-10 -bottom-10 w-32 h-32 rounded-full bg-white/10" />
        <TopBar
          inverted
          large
          title={<span className="text-[18px] font-extrabold tracking-tight">{name}</span>}
          subtitle={<span className="flex items-center gap-1.5 text-white/80"><MapPin size={12} />{zone}구역 · {title}</span>}
          right={<><SyncDot inverted /><IconButton inverted label="로그아웃" onClick={() => setLogoutAsk(true)}><LogOut size={19} /></IconButton></>}
        />
        <div className="relative px-4 pb-8 pt-1 animate-fade-up">
          <div className="text-[12.5px] font-bold text-white/80 flex items-center gap-1.5"><ClipboardCheck size={14} /> 1차 검토</div>
          <div className="mt-1 display text-[32px] font-extrabold tabular-nums">검토 대기 {pending.length}건</div>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            {urgent > 0 && <Badge size="sm" color="#fff" bg="rgba(220,38,38,.85)" icon={<Bell size={11} />}>긴급 {urgent}건</Badge>}
            <Badge size="sm" color="#fff" bg="rgba(255,255,255,.18)">담당 건물 {z?.buildings.length ?? 0}개</Badge>
            <Badge size="sm" color="#fff" bg="rgba(255,255,255,.18)">이번 달 승인 {approved.filter(r => r.midApprovedAt && new Date(r.midApprovedAt).getMonth() === new Date().getMonth()).length}</Badge>
          </div>
        </div>
      </div>

      <Section className="-mt-5 relative">
        <Card padded={false} className="p-1.5">
          <Segmented
            value={tab}
            onChange={onTab}
            color={MID_COLOR}
            options={[
              { id: '검토중', label: '검토 대기', count: pending.length },
              { id: '1차승인', label: '1차승인', count: approved.length },
              { id: '반려', label: '반려', count: rejected.length },
            ]}
          />
        </Card>
      </Section>

      <Section className="pt-4">
        {list.length === 0 ? (
          <Card><EmptyState icon={<ClipboardCheck size={28} />} title={tab === '검토중' ? '검토할 신고가 없습니다' : tab === '1차승인' ? '승인한 신고가 없습니다' : '반려한 신고가 없습니다'} desc={tab === '검토중' ? `${zone}구역 건물에 새 신고가 접수되면 알려드립니다.` : undefined} /></Card>
        ) : (
          <div className="space-y-2.5">
            {list.map((r, i) => <MidReportCard key={r.id} report={r} onClick={() => onOpen(r)} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }} />)}
          </div>
        )}
      </Section>

      <Sheet open={logoutAsk} onClose={() => setLogoutAsk(false)} title="로그아웃" footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setLogoutAsk(false)}>취소</Button><Button full variant="danger" onClick={onLogout}>로그아웃</Button></div>}>
        <p className="text-[14px] text-ink-2">자동 로그인이 해제됩니다.</p>
      </Sheet>
    </div>
  );
}

// ── 상세 ────────────────────────────────────────────────────────
export function MidDetail({
  report, onBack, onApprove, onReject, onDoc,
}: { report: IssueReport; onBack: () => void; onApprove: () => void; onReject: (note: string) => void; onDoc: () => void }) {
  const r = report;
  const cat = CATEGORIES.find(c => c.id === r.category);
  const dept = DEPARTMENTS.find(d => d.id === r.department);
  const pending = isPendingMid(r);
  const [approveAsk, setApproveAsk] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState('');
  const [opinion, setOpinion] = useState<ReviewOpinion | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [drafting, setDrafting] = useState(false);

  const runReview = async () => {
    setReviewing(true);
    try {
      const o = await reviewReport(r, loadReports());
      setOpinion(o);
      if (o.model.startsWith('offline')) toast({ title: 'AI 미연결', body: '규칙 기반으로 검토 의견을 만들었어요', tone: 'info' });
    } finally {
      setReviewing(false);
    }
  };
  const runRejectDraft = async () => {
    setDrafting(true);
    try {
      const d = await draftRejectReason(r, note.trim() || opinion?.suggestedNote);
      setNote(d.text);
      const offline = d.model.startsWith('offline');
      toast({ title: offline ? '템플릿 문구를 넣었어요' : 'AI가 반려 사유를 작성했어요', body: '내용을 확인·수정한 뒤 반려하세요', tone: offline ? 'info' : 'ai' });
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="pb-32 min-h-screen">
      <TopBar title="신고 검토" subtitle={`${r.id} · ${SOURCE_LABEL[r.source ?? 'manual']}`} onBack={onBack} right={<MidStatusBadge status={(r.midStatus ?? '검토중') as MidApprovalStatus} />} className="no-print" />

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
            {dept && <Badge color={dept.color} bg={dept.color + '18'}>{dept.icon} {dept.name}</Badge>}
            <SourceBadge source={r.source} size="sm" />
            <DupPill count={r.duplicateCount} size="sm" />
            <AgePill iso={r.reportedAt} size="sm" />
          </div>
          {r.description && <p className="mt-3 text-[14px] text-ink-2 leading-relaxed bg-surface-2 rounded-xl p-3.5 whitespace-pre-wrap">{r.description}</p>}
        </Card>

        {r.aiAnalysis && <AiAnalysisCard analysis={r.aiAnalysis} className="animate-fade-up" />}

        {pending && (
          <Card className="animate-fade-up border-ai-from/15" style={{ animationDelay: '60ms', background: 'linear-gradient(180deg, #faf8ff 0%, #ffffff 70%)' }}>
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0"><Sparkles size={16} /></span>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-extrabold text-ink">AI 1차 검토 의견</div>
                <div className="text-[11.5px] text-ink-3">내용·사진·위치·중복 여부를 보고 승인/반려를 추천합니다</div>
              </div>
            </div>
            {!opinion ? (
              <Button variant="ai" full className="mt-3" loading={reviewing} icon={<Sparkles size={15} />} onClick={runReview}>
                {reviewing ? '검토 중' : 'AI 검토 의견 받기'}
              </Button>
            ) : (
              <div className="mt-3 space-y-2.5">
                <DraftMark model={opinion.model} loading={reviewing} onRedo={runReview} label="AI 의견" hint="최종 판단은 중간관리자가 합니다" />
                <div className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-[13.5px] font-extrabold" style={{ color: REC[opinion.recommendation].color, background: REC[opinion.recommendation].bg }}>
                  {opinion.recommendation === 'approve' ? <CircleCheck size={15} /> : opinion.recommendation === 'reject' ? <X size={15} /> : <Search size={15} />}
                  {REC[opinion.recommendation].label}
                </div>
                <ul className="space-y-1">
                  {opinion.reasons.map(x => <li key={x} className="flex items-start gap-2 text-[13px] text-ink-2"><span className="mt-[7px] w-1.5 h-1.5 rounded-full ai-gradient shrink-0" />{x}</li>)}
                </ul>
                {opinion.similarIds.length > 0 && (
                  <p className="text-[12px] font-bold text-orange-700 bg-orange-50 rounded-xl px-3 py-2">비슷한 미완료 신고: {opinion.similarIds.join(', ')}</p>
                )}
                <p className="text-[12.5px] text-ink-2 bg-surface-2 rounded-xl px-3 py-2 leading-relaxed">{opinion.suggestedNote}</p>
                {opinion.recommendation === 'reject' && (
                  <Button variant="secondary" size="sm" className="!text-danger" onClick={() => { setNote(opinion.suggestedNote); setRejectOpen(true); }}>이 사유로 반려 작성</Button>
                )}
              </div>
            )}
          </Card>
        )}

        <Card className="animate-fade-up" style={{ animationDelay: '80ms' }}>
          <InfoGrid rows={[
            { label: '건물', value: r.buildingName },
            { label: '분류', value: `${cat?.icon ?? ''} ${r.category}` },
            { label: '신고자', value: r.reportedBy },
            { label: '접수', value: fmtDateTime(r.reportedAt) },
            { label: '담당 부서', value: dept ? `${dept.icon} ${dept.name}` : '-' },
            { label: '처리 상태', value: <StatusBadge status={r.status} size="xs" /> },
          ]} />
          {r.midStatus === '1차승인' && (
            <p className="mt-3 text-[13px] font-bold rounded-xl px-3 py-2 inline-flex items-center gap-1.5" style={{ background: '#f3f0ff', color: MID_COLOR }}><CircleCheck size={14} /> {r.midManagerName} · {fmtDateTime(r.midApprovedAt)} 승인</p>
          )}
          {r.midStatus === '반려' && r.midManagerNote && (
            <p className="mt-3 text-[13px] text-danger bg-red-50 rounded-xl px-3 py-2"><b>반려 사유</b> · {r.midManagerNote}</p>
          )}
        </Card>

        {r.midStatus === '1차승인' && (
          <Card className="animate-fade-up" style={{ animationDelay: '120ms' }}>
            <StatusTimeline report={r} color={MID_COLOR} />
          </Card>
        )}

        {r.midStatus === '1차승인' && (
          <button onClick={onDoc} className="press w-full rounded-xl2 p-4 flex items-center gap-3 text-left border animate-fade-up" style={{ background: '#f3f0ff', borderColor: '#ddd6fe', animationDelay: '160ms' }}>
            <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: MID_COLOR }}><FileText size={18} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14.5px] font-extrabold" style={{ color: MID_COLOR }}>공문 · 시설보수신청서</span>
              <span className="block text-xs text-ink-3 mt-0.5">AI 초안으로 작성하고 인쇄·다운로드</span>
            </span>
            <ChevronRight size={18} className="text-ink-4" />
          </button>
        )}

        {r.comments.length > 0 && (
          <Card className="animate-fade-up" style={{ animationDelay: '180ms' }}>
            <SectionTitle className="!px-0 !mb-2">메시지 <span className="text-ink-4 text-[13px]">{r.comments.length}</span></SectionTitle>
            <div className="space-y-2">
              {r.comments.map(c => (
                <div key={c.id} className="rounded-xl px-3.5 py-2.5 text-[13.5px] bg-surface-2 border border-line">
                  <div className="flex justify-between gap-2 mb-0.5"><span className="text-[12px] font-extrabold text-ink-2">{c.author}</span><span className="text-[11px] text-ink-4">{fmtDateTime(c.createdAt)}</span></div>
                  <p className="text-ink-2 whitespace-pre-wrap">{c.text}</p>
                </div>
              ))}
            </div>
          </Card>
        )}
      </Section>

      {pending && (
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] z-20 px-4 pb-4 pt-6 safe-bottom" style={{ background: 'linear-gradient(180deg, rgba(246,248,251,0) 0%, #f6f8fb 40%)' }}>
          <div className="grid grid-cols-[1fr_112px] gap-2">
            <Button size="lg" color={MID_COLOR} icon={<CircleCheck size={18} />} onClick={() => setApproveAsk(true)}>1차 승인</Button>
            <Button size="lg" variant="secondary" className="!text-danger !bg-red-50" icon={<X size={17} />} onClick={() => setRejectOpen(true)}>반려</Button>
          </div>
        </div>
      )}

      <Sheet
        open={approveAsk}
        onClose={() => setApproveAsk(false)}
        title="1차 승인할까요?"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setApproveAsk(false)}>취소</Button><Button full color={MID_COLOR} onClick={() => { setApproveAsk(false); onApprove(); }}>승인</Button></div>}
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">승인하면 <b>{dept?.name ?? '담당 부서'}</b> 관리자 대시보드에 신고가 전달되고, 공문을 작성할 수 있습니다.</p>
      </Sheet>

      <Sheet
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="반려 사유"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setRejectOpen(false)}>취소</Button><Button full variant="danger" disabled={!note.trim()} onClick={() => { onReject(note.trim()); setRejectOpen(false); setNote(''); }}>반려</Button></div>}
      >
        <div className="flex flex-wrap gap-1.5 mb-3">
          {QUICK_REASONS.map(q => (
            <button key={q} onClick={() => setNote(q)} className={`press h-11 px-3.5 rounded-full text-[12.5px] font-bold border ${note === q ? 'text-white border-transparent bg-danger' : 'bg-white text-ink-2 border-line'}`}>{q}</button>
          ))}
        </div>
        <Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="반려 사유를 입력하세요 (신고자에게 표시됩니다)" className="min-h-[110px]" />
        <Button variant="ai" size="sm" className="mt-2" loading={drafting} icon={<Sparkles size={14} />} onClick={runRejectDraft}>
          {drafting ? '작성 중' : note.trim() ? 'AI로 정중하게 다듬기' : 'AI 반려 사유 작성'}
        </Button>
        <p className="text-[11.5px] text-ink-4 mt-2">반려하면 신고 상태가 '보류'로 바뀌고 관리자에게는 전달되지 않습니다.</p>
      </Sheet>
    </div>
  );
}
