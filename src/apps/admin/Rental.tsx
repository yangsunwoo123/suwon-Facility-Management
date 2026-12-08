import { useMemo, useState, type CSSProperties } from 'react';
import { LogOut, CalendarDays, Users, Camera, Ban, ShieldAlert, TriangleAlert, CircleCheck, X, Phone, ChevronRight, Sparkles } from 'lucide-react';
import { TopBar, IconButton, SyncDot, Card, SectionTitle, Badge, Button, Sheet, Segmented, Field, Textarea, EmptyState, StatTile } from '../../components/ui';
import type { SportsApplication, SportsAppStatus, Penalty, PenaltyReason } from '../../data/types';
import { SPORTS_FACILITIES } from '../../data/sportsData';
import { getUserPenalties, isUserSuspended } from '../../data/store';
import { toast } from '../../lib/notify';
import { Section, InfoGrid, DraftMark } from './shared';
import { inspectReturnPhoto, draftPenaltyDetail, type ReturnInspection } from '../../ai';
import { fmtDateTime } from './utils';

export const RENTAL_COLOR = '#1a56db';

const RENTAL_STATUS_CFG: Record<SportsAppStatus, { color: string; bg: string }> = {
  '대기':    { color: '#d97706', bg: '#fef3c7' },
  '승인':    { color: '#059669', bg: '#d1fae5' },
  '반려':    { color: '#dc2626', bg: '#fee2e2' },
  '반납대기': { color: '#7c3aed', bg: '#f5f3ff' },
  '반납완료': { color: '#6b7280', bg: '#f1f5f9' },
};

export type RentalTab = 'pending' | 'return' | 'history';
const PENALTY_REASONS: PenaltyReason[] = ['예약 후 미이용', '시설 훼손', '시설 불결 사용', '규정 위반', '기타'];

function RentalStatusBadge({ status, size = 'xs' }: { status: SportsAppStatus; size?: 'xs' | 'sm' }) {
  const c = RENTAL_STATUS_CFG[status];
  return <Badge size={size} color={c.color} bg={c.bg} dot>{status}</Badge>;
}

function FacilityIcon({ id, size = 44 }: { id: SportsApplication['facilityId']; size?: number }) {
  const f = SPORTS_FACILITIES.find(x => x.id === id);
  return <span className="shrink-0 flex items-center justify-center rounded-xl" style={{ width: size, height: size, background: f?.bg ?? '#f1f5f9', fontSize: size * 0.5 }} aria-hidden>{f?.emoji ?? '🏟️'}</span>;
}

export function AppCard({ app, onClick, style, className = '' }: { app: SportsApplication; onClick: () => void; style?: CSSProperties; className?: string }) {
  const f = SPORTS_FACILITIES.find(x => x.id === app.facilityId);
  return (
    <button onClick={onClick} className={`press w-full text-left bg-white border border-line rounded-xl2 shadow-card p-3.5 flex gap-3 ${className}`} style={style}>
      <FacilityIcon id={app.facilityId} size={52} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 flex-wrap">
          <RentalStatusBadge status={app.status} />
          {app.status === '반납대기' && <Badge size="xs" color="#7c3aed" bg="#f5f3ff" icon={<Camera size={10} />}>사진 확인</Badge>}
        </span>
        <span className="block mt-1.5 text-[14.5px] font-bold text-ink leading-snug truncate" style={{ color: f?.color }}>{app.facilityName}</span>
        <span className="block text-[13px] font-semibold text-ink-2 truncate">{app.eventName}</span>
        <span className="flex items-center gap-2 mt-1.5 text-[12px] text-ink-3">
          <span className="inline-flex items-center gap-1 tabular-nums"><CalendarDays size={12} />{app.rentalDate} {app.rentalStartTime}~{app.rentalEndTime}</span>
          <span className="inline-flex items-center gap-1 tabular-nums"><Users size={12} />{app.participantCount}</span>
        </span>
        <span className="block text-[11.5px] text-ink-4 mt-1 truncate">{app.applicantName} · {app.department} · {app.teamName}</span>
      </span>
      <ChevronRight size={18} className="text-ink-4 self-center" />
    </button>
  );
}

// ── 대시보드 ────────────────────────────────────────────────────
export function RentalDashboard({
  apps, tab, onTab, onOpen, onLogout,
}: { apps: SportsApplication[]; tab: RentalTab; onTab: (t: RentalTab) => void; onOpen: (a: SportsApplication) => void; onLogout: () => void }) {
  const pending = apps.filter(a => a.status === '대기');
  const ret = apps.filter(a => a.status === '반납대기');
  const history = apps.filter(a => ['승인', '반려', '반납완료'].includes(a.status));
  const current = tab === 'pending' ? pending : tab === 'return' ? ret : history;
  const [logoutAsk, setLogoutAsk] = useState(false);

  const sorted = useMemo(() => [...current].sort((a, b) => tab === 'history'
    ? new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    : a.rentalDate.localeCompare(b.rentalDate) || a.rentalStartTime.localeCompare(b.rentalStartTime)), [current, tab]);

  return (
    <div className="pb-10 min-h-screen">
      <TopBar
        large
        title={<span className="text-[18px] font-extrabold tracking-tight">시설 대관팀</span>}
        subtitle={<span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: RENTAL_COLOR }} />관리자 · 체육시설 대관</span>}
        right={<><SyncDot /><IconButton label="로그아웃" onClick={() => setLogoutAsk(true)}><LogOut size={19} /></IconButton></>}
      />

      <Section className="pt-4">
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'pending' as RentalTab, label: '승인 대기', value: pending.length, color: '#d97706' },
            { id: 'return' as RentalTab, label: '반납 확인', value: ret.length, color: '#7c3aed' },
            { id: 'history' as RentalTab, label: '처리 완료', value: history.length, color: '#059669' },
          ].map((s, i) => (
            <div key={s.id} className="animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
              <StatTile label={s.label} value={s.value} color={s.color} active={tab === s.id} onClick={() => onTab(s.id)} />
            </div>
          ))}
        </div>
      </Section>

      <Section className="pt-3">
        <Segmented
          value={tab}
          onChange={onTab}
          color={RENTAL_COLOR}
          options={[
            { id: 'pending', label: '승인 대기', count: pending.length },
            { id: 'return', label: '반납 확인', count: ret.length },
            { id: 'history', label: '완료 내역' },
          ]}
        />
      </Section>

      <Section className="pt-3">
        {sorted.length === 0 ? (
          <Card><EmptyState title={tab === 'pending' ? '대기 중인 신청이 없습니다' : tab === 'return' ? '반납 확인 요청이 없습니다' : '완료된 내역이 없습니다'} desc={tab === 'pending' ? '새 대관 신청이 들어오면 여기에 표시됩니다.' : undefined} /></Card>
        ) : (
          <div className="space-y-2.5">
            {sorted.map((a, i) => <AppCard key={a.id} app={a} onClick={() => onOpen(a)} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }} />)}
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
export function RentalDetail({
  app, adminName, onBack, onSetStatus, onAddPenalty, onSuspend, onUnsuspend,
}: {
  app: SportsApplication;
  adminName: string;
  onBack: () => void;
  onSetStatus: (s: SportsAppStatus) => void;
  onAddPenalty: (p: Penalty) => void;
  onSuspend: () => void;
  onUnsuspend: () => void;
}) {
  const f = SPORTS_FACILITIES.find(x => x.id === app.facilityId);
  // 부모가 key={app.id}로 렌더링하므로 신청 건이 바뀌면 상태가 새로 초기화됨
  const [penalties, setPenalties] = useState<Penalty[]>(() => getUserPenalties(app.applicantId));
  const [suspended, setSuspended] = useState(() => isUserSuspended(app.applicantId));
  const [confirm, setConfirm] = useState<SportsAppStatus | null>(null);
  const [penaltyOpen, setPenaltyOpen] = useState(false);
  const [reason, setReason] = useState<PenaltyReason>('예약 후 미이용');
  const [detail, setDetail] = useState('');
  const [suspendAsk, setSuspendAsk] = useState<'suspend' | 'unsuspend' | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [inspection, setInspection] = useState<ReturnInspection | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [detailModel, setDetailModel] = useState('');
  const [detailBusy, setDetailBusy] = useState(false);

  const runInspection = async () => {
    if (!app.returnPhotoUrl) return;
    setInspecting(true);
    try {
      const res = await inspectReturnPhoto(app.returnPhotoUrl, app.facilityName);
      setInspection(res);
      if (res.model === 'offline') toast({ title: 'AI 미연결', body: res.summary, tone: 'info' });
      else if (res.suggestedPenalty) toast({ title: '제재 검토 필요', body: `${res.suggestedPenalty} 정황이 보입니다`, tone: 'ai' });
    } finally {
      setInspecting(false);
    }
  };
  const runDetailDraft = async () => {
    setDetailBusy(true);
    try {
      const hint = [detail.trim(), inspection && !inspection.ok && inspection.model !== 'offline' ? `AI 점검: ${inspection.summary} ${inspection.issues.join(', ')}` : ''].filter(Boolean).join('\n');
      const d = await draftPenaltyDetail(app, reason, hint || undefined);
      setDetail(d.text); setDetailModel(d.model);
    } finally {
      setDetailBusy(false);
    }
  };

  const refresh = () => { setPenalties(getUserPenalties(app.applicantId)); setSuspended(isUserSuspended(app.applicantId)); };

  const applyStatus = () => {
    if (!confirm) return;
    onSetStatus(confirm);
    toast({ title: confirm === '승인' ? '대관을 승인했습니다' : confirm === '반려' ? '신청을 반려했습니다' : '반납을 승인했습니다', body: `${app.facilityName} · ${app.rentalDate}`, tone: confirm === '반려' ? 'warning' : 'success' });
    setConfirm(null);
  };

  const issuePenalty = () => {
    onAddPenalty({
      id: `PEN-${Date.now()}`, userId: app.applicantId, reason, detail, applicationId: app.id,
      facilityName: app.facilityName, rentalDate: app.rentalDate, issuedBy: adminName, issuedAt: new Date().toISOString(),
    });
    refresh();
    setPenaltyOpen(false); setDetail(''); setReason('예약 후 미이용');
    toast({ title: '제재를 부여했습니다', body: `${app.applicantName} · ${reason}`, tone: 'warning' });
  };

  const pc = penalties.length;
  const pcColor = pc >= 3 ? '#dc2626' : pc > 0 ? '#d97706' : '#059669';

  return (
    <div className="pb-10 min-h-screen">
      <TopBar title="대관 신청 상세" subtitle={app.id} onBack={onBack} right={<RentalStatusBadge status={app.status} size="sm" />} />

      <Section className="pt-4 space-y-3">
        <Card className="animate-fade-up">
          <div className="flex items-center gap-3">
            <FacilityIcon id={app.facilityId} size={52} />
            <div className="flex-1 min-w-0">
              <div className="text-[17px] font-extrabold leading-tight" style={{ color: f?.color }}>{app.facilityName}</div>
              <div className="text-[13.5px] font-semibold text-ink-2 truncate">{app.eventName}</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-surface-2 px-3 py-2.5">
              <div className="text-[10.5px] font-bold text-ink-4">대관 일시</div>
              <div className="text-[14px] font-extrabold text-ink tabular-nums">{app.rentalDate}</div>
              <div className="text-[12.5px] font-bold text-ink-2 tabular-nums">{app.rentalStartTime} ~ {app.rentalEndTime}</div>
            </div>
            <div className="rounded-xl bg-surface-2 px-3 py-2.5">
              <div className="text-[10.5px] font-bold text-ink-4">참가 인원</div>
              <div className="text-[14px] font-extrabold text-ink tabular-nums">{app.participantCount}명</div>
              <div className="text-[12px] text-ink-3 truncate">{app.participantNotes || '-'}</div>
            </div>
          </div>
        </Card>

        <Card className="animate-fade-up" style={{ animationDelay: '60ms' }}>
          <SectionTitle className="!px-0 !mb-2">신청 정보</SectionTitle>
          <InfoGrid rows={[
            { label: '신청자', value: app.applicantName },
            { label: '학번/ID', value: app.applicantId },
            { label: '연락처', value: <a href={`tel:${app.applicantPhone}`} className="inline-flex items-center gap-1" style={{ color: RENTAL_COLOR }}><Phone size={12} />{app.applicantPhone}</a> },
            { label: '단체명', value: app.teamName },
            { label: '소속', value: app.department },
            { label: '신청일', value: app.applicationDate },
            { label: '신청 사유', value: app.reason },
            { label: '최근 변경', value: fmtDateTime(app.updatedAt) },
          ]} />
          {app.signatureDataUrl && (
            <div className="mt-3 pt-3 border-t border-line">
              <div className="text-[11px] font-bold text-ink-4 mb-1">신청자 서명</div>
              <img src={app.signatureDataUrl} alt="서명" className="h-14 object-contain bg-surface-2 rounded-lg px-2" />
            </div>
          )}
        </Card>

        {app.returnPhotoUrl && (
          <Card padded={false} className="overflow-hidden animate-fade-up" style={{ animationDelay: '90ms' }}>
            <button onClick={() => setPhotoOpen(true)} className="w-full text-left">
              <img src={app.returnPhotoUrl} alt="반납 현장 사진" className="w-full object-cover" style={{ maxHeight: 260 }} />
            </button>
            <div className="px-4 py-2.5 flex items-center justify-between text-[12px] text-ink-3 font-semibold">
              <span className="inline-flex items-center gap-1.5"><Camera size={13} /> 반납 현장 사진</span>
              {app.returnRequestedAt && <span>반납 신청 {fmtDateTime(app.returnRequestedAt)}</span>}
            </div>
            <div className="px-4 pb-4">
              {!inspection ? (
                <Button variant="ai" full loading={inspecting} icon={<Sparkles size={15} />} onClick={runInspection}>
                  {inspecting ? '사진을 점검하는 중…' : 'AI 반납 점검'}
                </Button>
              ) : (
                <div className="space-y-2.5">
                  <DraftMark model={inspection.model} loading={inspecting} onRedo={runInspection} label="AI 점검" hint="최종 승인·제재는 관리자가 판단합니다" />
                  {inspection.model !== 'offline' && (
                    <>
                      <div className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-[13.5px] font-extrabold ${!inspection.isFacilityPhoto ? 'bg-surface-3 text-ink-2' : inspection.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-danger'}`}>
                        {inspection.ok ? <CircleCheck size={15} /> : <TriangleAlert size={15} />}
                        {!inspection.isFacilityPhoto ? '시설 사진이 아닌 것으로 보임' : inspection.ok ? '반납 승인 가능' : inspection.damage ? '시설 훼손 의심' : '정리 미흡'}
                        <span className="text-[11px] font-bold opacity-70">신뢰도 {Math.round(inspection.confidence * 100)}%</span>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[11.5px] font-bold text-ink-3"><span>청결도</span><span>{inspection.cleanliness}점</span></div>
                        <div className="mt-1 h-2 rounded-full bg-surface-3 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${inspection.cleanliness}%`, background: inspection.cleanliness >= 60 ? '#059669' : '#dc2626' }} /></div>
                      </div>
                    </>
                  )}
                  <p className="text-[13px] text-ink-2 leading-relaxed">{inspection.summary}</p>
                  {inspection.issues.length > 0 && (
                    <ul className="space-y-1">
                      {inspection.issues.map(x => <li key={x} className="flex items-start gap-2 text-[12.5px] text-ink-2"><span className="mt-[6px] w-1.5 h-1.5 rounded-full bg-danger shrink-0" />{x}</li>)}
                    </ul>
                  )}
                  {inspection.suggestedPenalty && app.status !== '반납완료' && (
                    <Button variant="secondary" size="sm" className="!text-danger" icon={<Ban size={14} />} onClick={() => { setReason(inspection.suggestedPenalty!); setPenaltyOpen(true); }}>
                      "{inspection.suggestedPenalty}" 사유로 제재 작성
                    </Button>
                  )}
                </div>
              )}
            </div>
          </Card>
        )}

        {app.status === '대기' && (
          <div className="grid grid-cols-[1fr_120px] gap-2 animate-fade-up" style={{ animationDelay: '120ms' }}>
            <Button size="lg" color="#059669" icon={<CircleCheck size={18} />} onClick={() => setConfirm('승인')}>대관 승인</Button>
            <Button size="lg" variant="secondary" className="!text-danger !bg-red-50" icon={<X size={17} />} onClick={() => setConfirm('반려')}>반려</Button>
          </div>
        )}
        {app.status === '반납대기' && (
          <Button full size="lg" color="#7c3aed" icon={<CircleCheck size={18} />} onClick={() => setConfirm('반납완료')} className="animate-fade-up">반납 승인</Button>
        )}
        {(app.status === '승인' || app.status === '반납완료' || app.status === '반려') && (
          <div className="rounded-xl2 px-4 py-3 text-center text-[13.5px] font-bold animate-fade-up" style={{ background: RENTAL_STATUS_CFG[app.status].bg, color: RENTAL_STATUS_CFG[app.status].color }}>
            {app.status === '승인' ? '승인된 신청 — 사용 중 또는 반납 대기' : app.status === '반납완료' ? '반납 처리 완료' : '반려된 신청'}
          </div>
        )}

        {/* 제재 */}
        <Card className="animate-fade-up" style={{ animationDelay: '160ms' }}>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle className="!px-0 !mb-0"><span className="inline-flex items-center gap-1.5"><ShieldAlert size={16} /> 제재 현황</span></SectionTitle>
            <div className="flex items-center gap-1.5">
              <Badge size="sm" color={pcColor} bg={pcColor + '18'}>제재 {pc}회</Badge>
              {suspended && <Badge size="sm" color="#dc2626" bg="#fee2e2" icon={<Ban size={11} />}>이용정지</Badge>}
            </div>
          </div>

          {pc >= 3 && !suspended && (
            <p className="mt-3 text-[12.5px] font-bold text-danger bg-red-50 rounded-xl px-3 py-2 inline-flex items-center gap-1.5"><TriangleAlert size={13} /> 제재 3회 이상 — 이용정지 대상입니다</p>
          )}

          {penalties.length > 0 && (
            <ul className="mt-3 divide-y divide-line border border-line rounded-xl overflow-hidden">
              {penalties.map(p => (
                <li key={p.id} className="px-3.5 py-2.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-bold text-ink">{p.reason}</span>
                    <span className="text-[11px] text-ink-4 tabular-nums">{fmtDateTime(p.issuedAt)}</span>
                  </div>
                  <div className="text-[12px] text-ink-3 mt-0.5">{p.facilityName} · {p.rentalDate}{p.detail ? ` · ${p.detail}` : ''}</div>
                  <div className="text-[11px] text-ink-4 mt-0.5">부여: {p.issuedBy}</div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex gap-2">
            <Button full variant="outline" className="!text-danger" icon={<TriangleAlert size={15} />} onClick={() => setPenaltyOpen(true)}>제재 부여</Button>
            {suspended ? (
              <Button full color="#059669" icon={<CircleCheck size={15} />} onClick={() => setSuspendAsk('unsuspend')}>이용정지 해제</Button>
            ) : pc >= 3 ? (
              <Button full variant="danger" icon={<Ban size={15} />} onClick={() => setSuspendAsk('suspend')}>이용정지</Button>
            ) : null}
          </div>
        </Card>
      </Section>

      {/* 상태 변경 확인 */}
      <Sheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === '승인' ? '대관을 승인할까요?' : confirm === '반려' ? '신청을 반려할까요?' : '반납을 승인할까요?'}
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setConfirm(null)}>취소</Button><Button full color={confirm === '반려' ? '#dc2626' : confirm === '승인' ? '#059669' : '#7c3aed'} onClick={applyStatus}>{confirm === '승인' ? '승인' : confirm === '반려' ? '반려' : '반납 승인'}</Button></div>}
      >
        <div className="flex items-center gap-3 bg-surface-2 rounded-xl p-3">
          <FacilityIcon id={app.facilityId} />
          <div className="min-w-0">
            <div className="text-[14px] font-extrabold text-ink truncate">{app.facilityName}</div>
            <div className="text-[12.5px] text-ink-3 tabular-nums">{app.rentalDate} {app.rentalStartTime}~{app.rentalEndTime} · {app.applicantName}</div>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] text-ink-2 leading-relaxed">
          {confirm === '승인' ? '신청자 앱에 승인 상태가 표시되고 당일 사용 후 반납 신청을 받습니다.' : confirm === '반려' ? '신청자에게 반려 상태가 표시됩니다.' : '반납 사진을 확인했다면 승인하세요. 시설 훼손이 있으면 먼저 제재를 부여하세요.'}
        </p>
      </Sheet>

      {/* 제재 부여 */}
      <Sheet
        open={penaltyOpen}
        onClose={() => setPenaltyOpen(false)}
        title="제재 부여"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setPenaltyOpen(false)}>취소</Button><Button full variant="danger" onClick={issuePenalty}>제재 부여 확정</Button></div>}
      >
        <div className="text-[13px] text-ink-3 mb-3">{app.applicantName} ({app.applicantId}) · 현재 제재 {pc}회</div>
        <div className="text-[12.5px] font-bold text-ink-2 mb-1.5">사유</div>
        <div className="flex flex-wrap gap-1.5">
          {PENALTY_REASONS.map(r => (
            <button key={r} onClick={() => setReason(r)} className={`press h-10 px-3.5 rounded-full text-[13px] font-bold border ${reason === r ? 'text-white border-transparent bg-danger' : 'bg-white text-ink-2 border-line'}`}>{r}</button>
          ))}
        </div>
        <Field label="상세 내용" hint="선택 — 신청자에게 표시됩니다">
          <Textarea value={detail} onChange={e => setDetail(e.target.value)} placeholder="예) 예약 시간 30분 경과 후에도 미출석" className="mt-1" />
        </Field>
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <Button variant="ai" size="sm" loading={detailBusy} icon={<Sparkles size={14} />} onClick={runDetailDraft}>
            {detailBusy ? '작성 중' : detail.trim() ? 'AI로 문장 다듬기' : 'AI 상세 사유 작성'}
          </Button>
          {detailModel && <DraftMark model={detailModel} />}
        </div>
      </Sheet>

      {/* 이용정지 */}
      <Sheet
        open={!!suspendAsk}
        onClose={() => setSuspendAsk(null)}
        title={suspendAsk === 'suspend' ? '이용정지 처리' : '이용정지 해제'}
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setSuspendAsk(null)}>취소</Button><Button full variant={suspendAsk === 'suspend' ? 'danger' : 'primary'} color="#059669" onClick={() => { if (suspendAsk === 'suspend') { onSuspend(); toast({ title: '이용정지 처리했습니다', body: app.applicantName, tone: 'danger' }); } else { onUnsuspend(); toast({ title: '이용정지를 해제했습니다', body: app.applicantName, tone: 'success' }); } refresh(); setSuspendAsk(null); }}>{suspendAsk === 'suspend' ? '이용정지' : '해제'}</Button></div>}
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">
          {suspendAsk === 'suspend'
            ? <><b>{app.applicantName}</b> 사용자의 체육시설 대관 신청이 차단됩니다. 해제는 이 화면에서 언제든 가능합니다.</>
            : <><b>{app.applicantName}</b> 사용자가 다시 대관을 신청할 수 있게 됩니다.</>}
        </p>
      </Sheet>

      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title="반납 현장 사진">
        {app.returnPhotoUrl && <img src={app.returnPhotoUrl} alt="반납 현장 사진" className="w-full rounded-xl" />}
      </Sheet>
    </div>
  );
}
