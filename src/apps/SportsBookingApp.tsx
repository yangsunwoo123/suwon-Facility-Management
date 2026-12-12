/**
 * 스포츠 시설 대관 — 캘린더 · 신청 · 내 신청 · 서명/PDF · 반납 · 제재 내역
 * (UI 키트 기반 리스타일. 데이터 구조·검증 규칙·PDF 출력 로직은 기존과 동일)
 */
import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import {
  AlertTriangle, Calendar as CalendarIcon, Camera, Check, ChevronLeft, ChevronRight, Clock, Eraser, FileText,
  Inbox, PenLine, Plus, Printer, ShieldAlert, Sparkles, ScanLine, Users, MapPin, RotateCcw, ShieldCheck,
} from 'lucide-react';
import { Badge, Button, Card, Chip, EmptyState, Field, IconButton, Input, SectionTitle, Textarea, TopBar } from '../components/ui';
import { loadSportsApplications, addSportsApplication, updateSportsApplication, getUserPenalties, isUserSuspended, onStoreChange } from '../data/store';
import { SPORTS_FACILITIES, FACILITY_MIN_PARTICIPANTS, RETURN_CHECKPOINTS, type ReturnCheckpoint } from '../data/sportsData';
import { getFacilityReturnRefs } from '../data/returnRefs';
import { locate } from '../lib/geolocate';
import { isOnCampus } from '../data/geo';
import { toast } from '../lib/notify';
import { esc } from '../utils/docTemplates';
import { aiAvailable, compressImage, draftRentalApplication, extractRentalFormFromImage, extractParticipantsFromImage, inspectReturnSet, type ReturnSetResult } from '../ai';
import type { SportsApplication, SportsFacilityId, Penalty, SportsAppStatus, ReturnPhoto, ReturnReview } from '../data/types';

type Screen = 'calendar' | 'apply' | 'myapps' | 'appdetail' | 'sign' | 'return' | 'penalties';
/** 참가자 한 명: 학번 + 이름. 포털 계정 조회 없이 최소 인원만큼 적는다 */
type Participant = { no: string; name: string };
const STUDENT_NO = /^\d{6,10}$/;
const emptyParticipant = (): Participant => ({ no: '', name: '' });
const participantOk = (p: Participant) => STUDENT_NO.test(p.no) && p.name.trim().length > 0;

const PRIMARY = '#1a56db';

const STATUS_CFG: Record<SportsAppStatus, { color: string; bg: string }> = {
  '대기':    { color: '#d97706', bg: '#fef3c7' },
  '승인':    { color: '#059669', bg: '#d1fae5' },
  '반려':    { color: '#dc2626', bg: '#fee2e2' },
  '반납대기': { color: '#7c3aed', bg: '#f5f3ff' },
  '반납완료': { color: '#6b7280', bg: '#f1f5f9' },
};

// ── Time helpers ──────────────────────────────────────────────────
function timeToMin(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function generateTimeSlots(): string[] {
  const slots: string[] = [];
  for (let min = 9 * 60; min <= 21 * 60; min += 30) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  return slots;
}
const TIME_SLOTS = generateTimeSlots();

// ── Calendar helpers ──────────────────────────────────────────────
function getDaysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate(); }
function getFirstDow(y: number, m: number) { return new Date(y, m, 1).getDay(); }
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

// ── PDF print ────────────────────────────────────────────────────
/** 서명은 캔버스에서 만든 data:image/png 만 허용. 다른 값(클라우드에서 온 임의 문자열 등)은 빈 이미지로 대체 */
const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
function safeImageSrc(src: string): string {
  return SAFE_IMAGE_DATA_URL.test(src) && src.length < 2_000_000 ? src : 'data:,';
}

/** 기기 로컬 날짜 'YYYY-MM-DD' (toISOString은 UTC라 밤 9시 이후 날짜가 하루 어긋남) */
function localYmd(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 사진에서 읽은 시설 힌트 → 시설. 키워드 우선, 없으면 null */
function matchFacility(hint?: string | null) {
  const h = (hint ?? '').replace(/\s/g, '');
  if (!h) return null;
  if (/테니스/.test(h)) return SPORTS_FACILITIES.find(f => f.id === 'tennis') ?? null;
  if (/법정|법대/.test(h)) return SPORTS_FACILITIES.find(f => f.id === 'futsal-law') ?? null;
  if (/대운동장|운동장|풋살/.test(h)) return SPORTS_FACILITIES.find(f => f.id === 'futsal-main') ?? null;
  return SPORTS_FACILITIES.find(f => h.includes(f.name.replace(/\s/g, ''))) ?? null;
}

/** 'YYYY-MM-DD' → 'YYYY년 M월 D일' (형식이 다르면 원문 그대로) */
function fmtKoDate(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : s;
}

function printPDF(appRaw: SportsApplication, sigRaw: string) {
  // 신청 데이터는 다른 기기(클라우드)에서 올 수 있으므로 document.write 전에 모든 값을 이스케이프한다
  const app = {
    teamName: esc(appRaw.teamName), facilityName: esc(appRaw.facilityName),
    rentalDate: esc(appRaw.rentalDate), rentalStartTime: esc(appRaw.rentalStartTime), rentalEndTime: esc(appRaw.rentalEndTime),
    participantCount: Math.max(0, Math.floor(Number(appRaw.participantCount)) || 0),
    applicantId: esc(appRaw.applicantId), applicantName: esc(appRaw.applicantName), applicantPhone: esc(appRaw.applicantPhone),
    department: esc(appRaw.department), participantNotes: esc(appRaw.participantNotes || ''),
    applicationDate: esc(fmtKoDate(String(appRaw.applicationDate ?? ''))),
    id: esc(appRaw.id),
  };
  const sig = safeImageSrc(sigRaw);
  const facilityTitle = appRaw.facilityName.includes('테니스') ? '테니스장 사용 승인서' : '풋살구장 사용 승인서';
  const win = window.open('', '_blank');
  if (!win) {
    toast({ title: '팝업이 차단되었어요', body: '브라우저에서 팝업을 허용한 뒤 다시 시도해주세요', tone: 'warning' });
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>${facilityTitle}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;padding:20mm 18mm;color:#000;font-size:10pt}
h1{text-align:center;font-size:18pt;font-weight:bold;margin:6mm 0 8mm}
.approval-grid{float:right;border-collapse:collapse;margin-bottom:2mm}
.approval-grid td{border:1px solid #555;width:18mm;height:10mm;text-align:center;font-size:8pt;vertical-align:middle}
.approval-grid .top-row td{height:7mm;background:#f3f4f6;font-weight:bold}
.clearfix::after{content:'';display:table;clear:both}
table{width:100%;border-collapse:collapse;margin-bottom:8mm}
th,td{border:1px solid #555;padding:3mm 4mm;vertical-align:middle}
th{background:#f3f4f6;font-weight:bold;width:25%;white-space:nowrap}
td{word-break:break-all}
.notes-td{min-height:20mm;vertical-align:top;white-space:pre-wrap}
.stamp-cell{text-align:center;color:#c00;font-size:22pt;font-weight:bold;border:2px solid #c00;width:18mm;height:14mm;vertical-align:middle}
.approve-text{text-align:center;margin:8mm 0 6mm;font-size:11pt}
.sign-row{display:flex;justify-content:space-between;align-items:flex-end;margin:8mm 0}
.sign-left{font-size:11pt;font-weight:bold;letter-spacing:2px}
.sign-right{text-align:right}
.sign-right p{font-size:10pt;margin-bottom:2mm}
.sign-box img{width:50mm;height:20mm;border:1px solid #999;display:block;object-fit:contain;background:#fff}
.footnote{font-size:8.5pt;margin-top:6mm;color:#333}
.footnote p{margin-bottom:1mm}
.appnum{text-align:right;font-size:8.5pt;margin-top:4mm}
.print-btn{display:block;margin:10mm auto 0;padding:6px 20px;background:#1a56db;color:#fff;border:none;border-radius:5px;font-size:10pt;cursor:pointer}
@media print{.print-btn{display:none}body{padding:12mm}}
</style></head><body>
<div class="clearfix">
  <table class="approval-grid" style="float:right;margin-bottom:4mm">
    <tr class="top-row"><td>결</td><td>담 당</td><td>과 장</td><td>총무처장</td></tr>
    <tr><td>재</td><td></td><td></td><td></td></tr>
  </table>
  <h1>${facilityTitle}</h1>
</div>
<table>
<tr><th>단체명</th><td colspan="3">${app.teamName}</td></tr>
<tr><th>일시</th><td colspan="3">${app.rentalDate}(${app.rentalStartTime}~${app.rentalEndTime})</td></tr>
<tr><th>대여장소</th><td colspan="3">${app.facilityName}</td></tr>
<tr><th>참가예정인원</th><td>${app.participantCount}명</td><th>신청자 사번/학번</th><td>${app.applicantId}</td></tr>
<tr><th>신청자성명</th><td>${app.applicantName}</td><th>신청자 연락처</th><td>${app.applicantPhone}</td></tr>
<tr><th>소속 학과/부서명</th><td colspan="3">${app.department}</td></tr>
<tr><th>비고</th><td colspan="2" class="notes-td">${app.participantNotes}</td><td class="stamp-cell">승인</td></tr>
</table>
<p class="approve-text">위와 같이 ${app.facilityName} 사용을 승인합니다.</p>
<div class="sign-row">
  <div class="sign-left">수 원 대 학 교 총 장 귀 하</div>
  <div class="sign-right">
    <p>${app.applicationDate}일</p>
    <p>신청인(대표자) &nbsp;&nbsp; ${app.applicantName} &nbsp; (인)</p>
    <img src="${sig}" alt="서명" style="width:50mm;height:20mm;border:1px solid #999;object-fit:contain;background:#fff;margin-top:2mm"/>
  </div>
</div>
<div class="footnote">
  <p>※ 1. ${app.facilityName} 사용수칙 반드시 별첨할 것.</p>
  <p>&nbsp;&nbsp;&nbsp;2. 연락처 반드시 기재할 것.</p>
</div>
<p class="appnum">신청번호: ${app.id}</p>
<button class="print-btn" onclick="window.print()">출력 / PDF 저장</button>
</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
}

// ── Small presentational helpers ─────────────────────────────────
const selectCls = 'w-full h-12 bg-white border border-line rounded-xl px-3.5 text-[15px] text-ink transition focus:border-brand-500 focus:shadow-ring focus:outline-none disabled:bg-surface-3 disabled:text-ink-3 appearance-none';

function StatusPill({ status, size = 'sm' }: { status: SportsAppStatus; size?: 'xs' | 'sm' }) {
  const c = STATUS_CFG[status];
  return <Badge color={c.color} bg={c.bg} size={size} dot>{status}</Badge>;
}

/** 여러 컨트롤을 묶는 라벨 그룹 (kit Field는 <label>이라 단일 입력 전용) */
function Group({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-bold text-ink-2">{label}{required && <span className="text-danger ml-0.5">*</span>}</p>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-4">{hint}</p>}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line last:border-0">
      <span className="w-24 shrink-0 text-[12.5px] font-semibold text-ink-4">{label}</span>
      <span className="flex-1 text-[13.5px] text-ink font-medium break-words">{value}</span>
    </div>
  );
}

function PenaltyButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="press h-9 px-3 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1"
      style={count > 0 ? { background: '#fee2e2', color: '#dc2626' } : { background: '#f1f5f9', color: '#64748b' }}
    >
      <ShieldAlert size={14} />제재{count > 0 ? ` ${count}` : ''}
    </button>
  );
}

// ── Signature Pad ─────────────────────────────────────────────────
function SignaturePad({ onSave, onCancel }: { onSave: (dataUrl: string) => void; onCancel: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const [isEmpty, setIsEmpty] = useState(true);

  const getXY = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    drawing.current = true;
    lastPos.current = getXY(e);
    setIsEmpty(false);
  };

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getXY(e);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPos.current = pos;
  }, []);

  const endDraw = () => { drawing.current = false; };

  const clear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    setIsEmpty(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-center text-ink-3">아래 서명란에 손가락 또는 마우스로 서명하세요</p>
      <div className="relative w-full rounded-xl2 overflow-hidden border-2 bg-[#fafcff]" style={{ borderColor: PRIMARY }}>
        <canvas
          ref={canvasRef}
          width={680}
          height={200}
          className="w-full touch-none block"
          style={{ cursor: 'crosshair' }}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
        />
        {isEmpty && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[15px] font-bold text-brand-200 select-none">
            여기에 서명
          </span>
        )}
        <span className="absolute bottom-2 right-3 text-[11px] font-bold text-brand-200">서명</span>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" icon={<Eraser size={16} />} onClick={clear} className="flex-1">다시 서명</Button>
        <Button
          icon={<Printer size={16} />}
          disabled={isEmpty}
          onClick={() => !isEmpty && onSave(canvasRef.current!.toDataURL())}
          className="flex-[2]"
        >
          서명 완료 · 신청서 출력
        </Button>
      </div>
      <Button variant="ghost" size="sm" onClick={onCancel}>취소</Button>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────
export default function SportsBookingApp({ onBack, userName }: { onBack: () => void; userName: string }) {
  // All state at top (React Hooks rule)
  const [screen, setScreen]           = useState<Screen>('calendar');
  const [apps, setApps]               = useState<SportsApplication[]>(() => loadSportsApplications());
  const [selectedApp, setSelectedApp] = useState<SportsApplication | null>(null);
  const [calYear, setCalYear]         = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth]       = useState(() => new Date().getMonth());
  const [calFacilityFilter, setCalFacilityFilter] = useState<SportsFacilityId | 'ALL'>('ALL');
  const [calSelectedDate, setCalSelectedDate] = useState<string | null>(null);

  // Apply form fields
  const [fFacility, setFFacility]     = useState<SportsFacilityId | ''>('');
  const [fTeamName, setFTeamName]     = useState('');
  const [fPhone, setFPhone]           = useState('');
  const [fRentalDate, setFRentalDate] = useState('');
  const [fStartTime, setFStartTime]   = useState('');
  const [fEndTime, setFEndTime]       = useState('');
  const [fEventName, setFEventName]   = useState('');
  const [fReason, setFReason]         = useState('');
  const [fDept, setFDept]             = useState('');
  const [fCount, setFCount]           = useState('');
  const [fNotes, setFNotes]           = useState('');
  const [fError, setFError]           = useState('');
  const [fAppNum, setFAppNum]         = useState('');
  // 반납: 지정 위치별 사진 → AI 점검 묶음 결과
  const [returnShots, setReturnShots] = useState<Record<string, ReturnPhoto>>({});
  const [shotBusy, setShotBusy]       = useState('');
  const [setResult, setSetResult]     = useState<ReturnSetResult | null>(null);
  const [inspectProgress, setInspectProgress] = useState<[number, number]>([0, 0]);
  const [aiHint, setAiHint]           = useState('');
  const [aiBusy, setAiBusy]           = useState<'' | 'draft' | 'scan' | 'list'>('');
  const [aiDraftModel, setAiDraftModel] = useState('');
  const [inspecting, setInspecting]   = useState(false);

  // Penalty / suspension state
  const [isSuspended, setIsSuspended] = useState(() => isUserSuspended(userName));
  const [userPenalties, setUserPenalties] = useState<Penalty[]>(() => getUserPenalties(userName));
  const [participants, setParticipants] = useState<Participant[]>([]);

  const today = localYmd();

  // Listen for store changes (same-tab + cross-tab)
  useEffect(() => {
    const refresh = () => {
      setApps(loadSportsApplications());
      setIsSuspended(isUserSuspended(userName));
      setUserPenalties(getUserPenalties(userName));
    };
    const unsub = onStoreChange(refresh, ['sports_apps', 'penalties', 'suspensions']);
    window.addEventListener('storage', refresh);
    return () => { unsub(); window.removeEventListener('storage', refresh); };
  }, [userName]);

  // Reset participant fields when facility changes
  const selectFacility = (id: SportsFacilityId | '') => {
    setFFacility(id);
    setFError('');
    if (!id) { setParticipants([]); return; }
    const min = FACILITY_MIN_PARTICIPANTS[id] ?? 1;
    setParticipants(Array.from({ length: min }, () => emptyParticipant()));
  };

  const myApps = apps.filter(a => a.applicantId === userName);

  // ── Phone auto-format ──────────────────────────────────────────
  const handlePhone = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    let formatted = d;
    if (d.length > 7) formatted = `${d.slice(0,3)}-${d.slice(3,7)}-${d.slice(7)}`;
    else if (d.length > 3) formatted = `${d.slice(0,3)}-${d.slice(3)}`;
    setFPhone(formatted);
  };

  // ── Participant change handler ─────────────────────────────────
  const handleParticipantChange = (idx: number, field: keyof Participant, val: string) => {
    setParticipants(prev => {
      const next = [...prev];
      const cur = next[idx] ?? emptyParticipant();
      next[idx] = field === 'no' ? { ...cur, no: val.replace(/\D/g, '').slice(0, 10) } : { ...cur, name: val.slice(0, 20) };
      return next;
    });
    setFError('');
  };

  // ── Open apply pre-filled with date ──────────────────────────
  const openApply = (date?: string) => {
    selectFacility('');
    setFTeamName(''); setFPhone('');
    setFRentalDate(date ?? '');
    setFStartTime(''); setFEndTime('');
    setFEventName(''); setFReason(''); setFDept(''); setFCount(''); setFNotes('');
    setAiHint(''); setAiDraftModel(''); setAiBusy('');
    setFError('');
    setFAppNum(`SA-${Date.now().toString().slice(-6)}`);
    setScreen('apply');
  };

  // Computed values for apply screen
  const allParticipantsValid = !fFacility || participants.every(participantOk);
  const minParticipants = fFacility ? (FACILITY_MIN_PARTICIPANTS[fFacility] ?? 1) : 0;

  // ── AI 도우미 ──────────────────────────────────────────────────
  const facilityName = SPORTS_FACILITIES.find(f => f.id === fFacility)?.name ?? '';

  /** 요점 한 줄 → 행사명·신청사유·비고 초안 */
  const runRentalDraft = async () => {
    setAiBusy('draft');
    try {
      const d = await draftRentalApplication({ facilityName: facilityName || '풋살장', teamName: fTeamName, department: fDept, count: Number(fCount) || undefined, hint: aiHint });
      setFEventName(d.eventName); setFReason(d.reason);
      if (!fNotes.trim() && d.participantNotes) setFNotes(d.participantNotes);
      setAiDraftModel(d.model); setFError('');
      const offline = d.model.startsWith('offline');
      toast({ title: offline ? '템플릿으로 채웠어요' : 'AI가 신청 내용을 작성했어요', body: '행사명·사유를 확인하고 수정하세요', tone: offline ? 'info' : 'ai' });
    } finally {
      setAiBusy('');
    }
  };

  /** 추출된 참가자 목록(이름·학번)을 빈 입력칸부터 차례로 채우고 비고에도 적는다 */
  const applyParticipants = (list: { name: string; id: string }[], base?: Participant[]) => {
    const seen = new Set<string>();
    const rows: Participant[] = [];
    for (const p of list) {
      const no = p.id.replace(/\D/g, '').slice(0, 10);
      const key = no || p.name.trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      rows.push({ no, name: p.name.trim().slice(0, 20) });
    }
    let filled = 0;
    const newP = [...(base ?? participants)];
    for (const row of rows) {
      const slot = newP.findIndex(v => !v.no && !v.name);
      if (slot < 0) break;
      newP[slot] = row;
      filled++;
    }
    if (filled) setParticipants(newP);
    const names = rows.filter(p => p.name).map(p => `${p.name}${p.no ? `(${p.no})` : ''}`).join(', ');
    if (names) setFNotes(prev => prev.trim() ? `${prev.trim()}\n${names}` : names);
    return { filled, total: rows.length };
  };

  /** 종이 신청서 사진 → 폼 전체 */
  const onScanForm = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!aiAvailable()) { toast({ title: 'AI 미연결', body: '신청서 사진 읽기는 AI 연결 시에만 가능해요', tone: 'info' }); return; }
    setAiBusy('scan');
    try {
      const ex = await extractRentalFormFromImage(await compressImage(file, 1600, 0.85));
      if (!ex || !ex.rawText) { toast({ title: '글자를 읽지 못했어요', body: '더 밝고 선명하게 찍어 다시 시도해 주세요', tone: 'danger' }); return; }
      const fac = matchFacility(ex.facilityHint);
      let base: Participant[] | undefined;
      if (fac && fac.id !== fFacility) {
        selectFacility(fac.id);
        const min = FACILITY_MIN_PARTICIPANTS[fac.id] ?? 1;
        base = Array.from({ length: min }, () => emptyParticipant());
      }
      if (ex.teamName) setFTeamName(ex.teamName);
      if (ex.phone) handlePhone(ex.phone);
      if (ex.rentalDate && ex.rentalDate >= today) setFRentalDate(ex.rentalDate);
      if (ex.startTime && TIME_SLOTS.includes(ex.startTime)) { setFStartTime(ex.startTime); setFEndTime(ex.endTime && TIME_SLOTS.includes(ex.endTime) ? ex.endTime : ''); }
      if (ex.eventName) setFEventName(ex.eventName);
      if (ex.reason) setFReason(ex.reason);
      if (ex.department) setFDept(ex.department);
      if (ex.participantCount) setFCount(String(ex.participantCount));
      if (ex.notes) setFNotes(ex.notes);
      if (ex.participants.length) applyParticipants(ex.participants, base);
      setFError('');
      toast({ title: '신청서 내용을 불러왔어요', body: ex.confidence < 0.6 ? '인식 정확도가 낮아요. 항목을 꼭 확인하세요' : '빠진 항목만 채우면 돼요', tone: 'ai' });
    } finally {
      setAiBusy('');
    }
  };

  /** 참가자 명단·학생증 사진 → 참가자 아이디 */
  const onScanList = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!aiAvailable()) { toast({ title: 'AI 미연결', body: '명단 사진 읽기는 AI 연결 시에만 가능해요', tone: 'info' }); return; }
    setAiBusy('list');
    try {
      const ex = await extractParticipantsFromImage(await compressImage(file, 1600, 0.85));
      if (!ex || ex.participants.length === 0) { toast({ title: '명단을 읽지 못했어요', body: '이름과 학번이 잘 보이게 찍어 주세요', tone: 'danger' }); return; }
      const { filled, total } = applyParticipants(ex.participants);
      toast({ title: `${total}명을 읽었어요`, body: `${filled}명을 입력칸에 채우고 비고에 이름을 적었어요`, tone: 'ai' });
    } finally {
      setAiBusy('');
    }
  };

  /** 지정 위치 사진 1장 촬영: 압축 → 촬영 시각·GPS 기록. 갤러리의 오래된 파일은 거절 */
  const captureShot = async (cp: ReturnCheckpoint, file: File) => {
    const ageMs = Date.now() - (file.lastModified || Date.now());
    if (ageMs > 3 * 60_000) {
      toast({ title: '현장에서 바로 찍은 사진만 받아요', body: '갤러리의 기존 사진은 사용할 수 없어요', tone: 'warning' });
      return;
    }
    setShotBusy(cp.id);
    setSetResult(null);
    try {
      let url: string;
      try { url = await compressImage(file, 1024, 0.72); }
      catch {
        url = await new Promise<string>((res, rej) => {
          const r = new FileReader(); r.onloadend = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(file);
        });
      }
      let geo: ReturnPhoto['geo'] = null;
      try { const fix = await locate(6000); geo = { ...fix, onCampus: isOnCampus(fix) }; } catch { geo = null; }
      setReturnShots(prev => ({ ...prev, [cp.id]: { checkpointId: cp.id, label: cp.label, url, takenAt: new Date().toISOString(), geo } }));
    } finally {
      setShotBusy('');
    }
  };

  /** 지정 위치 사진을 모두 찍은 뒤 AI 점검(기준 사진과 비교). 전부 통과해야 반납 완료 */
  const runReturnInspection = async () => {
    if (!selectedApp) return;
    const cps = RETURN_CHECKPOINTS[selectedApp.facilityId];
    const photos = cps.map(c => returnShots[c.id]).filter(Boolean) as ReturnPhoto[];
    if (photos.length !== cps.length) return;
    setInspecting(true);
    setInspectProgress([0, photos.length]);
    try {
      const res = await inspectReturnSet(photos, selectedApp.facilityName, getFacilityReturnRefs(selectedApp.facilityId), (d, t) => setInspectProgress([d, t]));
      setSetResult(res);
      const next: Record<string, ReturnPhoto> = {};
      res.photos.forEach(ph => { next[ph.checkpointId] = ph; });
      setReturnShots(next);
      if (res.review === 'ai-passed') toast({ title: 'AI 점검 통과', body: res.headline, tone: 'success' });
      else if (res.review === 'ai-failed') toast({ title: '점검 미통과', body: `${res.failedLabels.join(', ')} 위치를 확인해 주세요`, tone: 'warning' });
      else toast({ title: 'AI 미연결', body: '대관팀이 사진을 직접 확인해요', tone: 'info' });
    } finally {
      setInspecting(false);
    }
  };

  /** 반납 확정. 통과 → 반납완료(자동), 미통과·AI 미연결 → 반납대기(대관팀 확인) */
  const finishReturn = (review: ReturnReview) => {
    if (!selectedApp) return;
    const cps = RETURN_CHECKPOINTS[selectedApp.facilityId];
    const photos = cps.map(c => returnShots[c.id]).filter(Boolean) as ReturnPhoto[];
    const now = new Date().toISOString();
    const passed = review === 'ai-passed';
    const updates: Partial<SportsApplication> = {
      status: passed ? '반납완료' : '반납대기',
      returnPhotos: photos,
      returnPhotoUrl: photos[0]?.url,
      returnRequestedAt: now,
      returnReview: review,
      returnReviewedAt: setResult?.reviewedAt ?? now,
      returnAutoApproved: passed,
      updatedAt: now,
    };
    updateSportsApplication(selectedApp.id, updates);
    setApps(loadSportsApplications());
    setSelectedApp(prev => prev ? { ...prev, ...updates } : null);
    setReturnShots({});
    setSetResult(null);
    toast(passed
      ? { title: '반납이 완료됐어요', body: 'AI 점검을 모두 통과해 바로 반납 처리됐어요', tone: 'success' }
      : review === 'ai-failed'
        ? { title: '반납 보류', body: '대관팀이 사진을 확인한 뒤 처리해요', tone: 'warning' }
        : { title: '반납 신청이 접수됐어요', body: 'AI 미연결 — 대관팀 확인 후 반납이 완료돼요', tone: 'info' });
    setScreen('appdetail');
  };

  // ── Submit ─────────────────────────────────────────────────────
  const handleSubmit = () => {
    if (isSuspended) {
      setFError('시설 대관 이용이 정지된 상태입니다. 관리팀에 문의하세요.');
      return;
    }
    if (!allParticipantsValid) {
      setFError(`참가자 ${minParticipants}명의 학번(숫자 6~10자리)과 이름을 모두 적어 주세요.`);
      return;
    }
    if (!fFacility || !fTeamName || !fPhone || !fRentalDate || !fStartTime || !fEndTime || !fEventName || !fReason || !fDept || !fCount) {
      setFError('모든 필수 항목을 입력해주세요.');
      return;
    }
    if (fRentalDate < today) {
      setFError('지난 날짜에는 신청할 수 없어요.');
      return;
    }
    if (fStartTime >= fEndTime) {
      setFError('종료 시간은 시작 시간보다 늦어야 해요.');
      return;
    }
    const dur = timeToMin(fEndTime) - timeToMin(fStartTime);
    if (dur > 120) {
      setFError('하루 사용 시간은 2시간을 초과할 수 없어요.');
      return;
    }
    const cnt = parseInt(fCount, 10);
    if (isNaN(cnt) || cnt < 1) {
      setFError('참가 인원을 올바르게 입력해주세요.');
      return;
    }
    if (cnt < minParticipants) {
      setFError(`이 시설은 최소 ${minParticipants}명 이상이어야 해요.`);
      return;
    }
    const noSet = new Set(participants.map(p => p.no));
    if (noSet.size !== participants.length) {
      setFError('같은 학번이 두 번 들어갔어요.');
      return;
    }
    const s0 = timeToMin(fStartTime), e0 = timeToMin(fEndTime);
    const clash = apps.find(a =>
      a.facilityId === fFacility && a.rentalDate === fRentalDate && a.status !== '반려' && a.status !== '반납완료'
      && timeToMin(a.rentalStartTime) < e0 && s0 < timeToMin(a.rentalEndTime));
    if (clash) {
      setFError(`같은 시간대에 이미 신청이 있어요 (${clash.rentalStartTime}~${clash.rentalEndTime}, ${clash.status}). 다른 시간을 골라 주세요.`);
      return;
    }
    const fac = SPORTS_FACILITIES.find(f => f.id === fFacility)!;
    const newApp: SportsApplication = {
      id: `SA-${Date.now()}`,
      facilityId: fFacility as SportsFacilityId,
      facilityName: fac.name,
      applicationDate: today,
      applicantId: userName,
      applicantName: userName,
      applicantPhone: fPhone,
      teamName: fTeamName,
      rentalDate: fRentalDate,
      rentalStartTime: fStartTime,
      rentalEndTime: fEndTime,
      eventName: fEventName,
      reason: fReason,
      department: fDept,
      participantCount: cnt,
      participantNotes: fNotes,
      participantIds: participants.map(p => p.no),
      participants: participants.map(p => ({ studentNo: p.no, name: p.name.trim() })),
      status: '대기',
      appliedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    addSportsApplication(newApp);
    setApps(loadSportsApplications());
    setSelectedApp(newApp);
    toast({ title: '대관 신청이 접수됐어요', body: `${fac.name} · ${fRentalDate} ${fStartTime}~${fEndTime}`, tone: 'success' });
    setScreen('appdetail');
  };

  // ── Calendar data ──────────────────────────────────────────────
  const filteredApps = calFacilityFilter === 'ALL'
    ? apps
    : apps.filter(a => a.facilityId === calFacilityFilter);

  const reservedDates: Record<string, { fac: typeof SPORTS_FACILITIES[0]; status: string }[]> = {};
  filteredApps.forEach(a => {
    if (a.status === '반려' || a.status === '반납완료') return;
    if (!reservedDates[a.rentalDate]) reservedDates[a.rentalDate] = [];
    const fac = SPORTS_FACILITIES.find(f => f.id === a.facilityId)!;
    reservedDates[a.rentalDate].push({ fac, status: a.status });
  });

  const selectedDateApps = calSelectedDate
    ? apps.filter(a => a.rentalDate === calSelectedDate && a.status !== '반려')
    : [];

  const daysInMonth = getDaysInMonth(calYear, calMonth);
  const firstDow = getFirstDow(calYear, calMonth);
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;

  const monthLabel = `${calYear}년 ${calMonth + 1}월`;
  const prevMonth = () => {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
    setCalSelectedDate(null);
  };
  const nextMonth = () => {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
    setCalSelectedDate(null);
  };

  // ── Screen: Penalties ──────────────────────────────────────────
  if (screen === 'penalties') {
    const warn = userPenalties.length >= 3;
    return (
      <div className="app-container min-h-screen pb-8">
        <TopBar title="내 제재 내역" subtitle="시설 대관 이용 제재 기록" onBack={() => setScreen('calendar')} />
        <div className="px-4 pt-4 space-y-3">
          {isSuspended ? (
            <Card className="flex items-center gap-3 border-red-100 bg-red-50 animate-fade-up">
              <span className="w-12 h-12 rounded-xl2 bg-white text-danger flex items-center justify-center shrink-0"><ShieldAlert size={24} /></span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-danger">이용정지 중</p>
                <p className="mt-0.5 text-xs text-red-700 leading-relaxed">현재 시설 대관 이용이 정지된 상태예요. 시설 대관팀에 문의해주세요.</p>
              </div>
            </Card>
          ) : (
            <Card className={`flex items-center gap-3 animate-fade-up ${warn ? 'bg-amber-50 border-amber-100' : 'bg-emerald-50 border-emerald-100'}`}>
              <span className={`w-12 h-12 rounded-xl2 bg-white flex items-center justify-center shrink-0 ${warn ? 'text-warn' : 'text-ok'}`}>
                {warn ? <AlertTriangle size={24} /> : <Check size={24} />}
              </span>
              <div className="min-w-0">
                <p className={`text-[15px] font-extrabold ${warn ? 'text-amber-700' : 'text-emerald-700'}`}>제재 {userPenalties.length}회 누적</p>
                <p className={`mt-0.5 text-xs leading-relaxed ${warn ? 'text-amber-800' : 'text-emerald-800'}`}>
                  {warn ? '제재 3회 이상 시 이용정지될 수 있어요.' : '정상 이용 가능 상태예요.'}
                </p>
              </div>
            </Card>
          )}

          {userPenalties.length === 0 ? (
            <EmptyState icon={<Check size={28} />} title="제재 내역이 없어요" desc="규정을 잘 지켜주셔서 감사해요" />
          ) : (
            userPenalties.map((p, idx) => (
              <Card key={p.id} className="animate-fade-up" style={{ animationDelay: `${(idx + 1) * 40}ms` }}>
                <div className="flex items-center justify-between mb-2.5">
                  <Badge color="#dc2626" bg="#fee2e2">제재 {idx + 1}회</Badge>
                  <Badge color="#d97706" bg="#fef3c7">{p.reason}</Badge>
                </div>
                <div className="-my-1">
                  <Row label="시설" value={p.facilityName} />
                  <Row label="대관일" value={p.rentalDate} />
                  {p.detail && <Row label="사유" value={p.detail} />}
                  <Row label="부여일" value={new Date(p.issuedAt).toLocaleDateString('ko-KR')} />
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    );
  }

  // ── Screen: Apply ──────────────────────────────────────────────
  if (screen === 'apply') {
    const appNum = fAppNum;
    const endOptions = fStartTime
      ? TIME_SLOTS.filter(t => t > fStartTime && timeToMin(t) - timeToMin(fStartTime) <= 120)
      : [];

    return (
      <div className="app-container flex flex-col min-h-screen">
        <TopBar title="대관 신청" subtitle="풋살장 · 테니스장" onBack={() => setScreen('calendar')} />
        <div className="flex-1 px-4 py-4 space-y-5 pb-6">

          {isSuspended && (
            <Card className="flex items-center gap-3 border-red-100 bg-red-50">
              <span className="w-10 h-10 rounded-xl bg-white text-danger flex items-center justify-center shrink-0"><ShieldAlert size={20} /></span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-extrabold text-danger">시설 대관 이용정지 상태</p>
                <p className="text-xs text-red-700">현재 이용정지된 상태예요. 시설 대관팀에 문의해주세요.</p>
              </div>
            </Card>
          )}

          <Card padded={false} className="px-4 py-1.5">
            <Row label="신청일자" value={today} />
            <Row label="신청자" value={userName} />
            <Row label="신청번호" value={<span className="font-mono">{appNum}</span>} />
          </Card>

          <Group label="운동장 구분" required>
            <div className="grid grid-cols-3 gap-2">
              {SPORTS_FACILITIES.map(f => {
                const on = fFacility === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => selectFacility(f.id)}
                    aria-pressed={on}
                    className="press min-h-[76px] rounded-xl2 border px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center transition"
                    style={on ? { borderColor: f.color, background: f.bg, boxShadow: `0 0 0 1px ${f.color}` } : { borderColor: '#e6eaf2', background: '#fff' }}
                  >
                    <span className="text-2xl leading-none">{f.emoji}</span>
                    <span className="text-[11.5px] font-bold leading-tight" style={{ color: on ? f.color : '#334155' }}>{f.name}</span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Card className="border-ai-from/20" style={{ background: '#faf8ff' }}>
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0"><Sparkles size={16} /></span>
              <div className="min-w-0">
                <div className="text-[14px] font-extrabold text-ink">AI 신청 도우미</div>
                <div className="text-[11.5px] text-ink-3">종이 신청서를 찍거나, 한 줄만 적으면 나머지를 채워요</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className={`press flex items-center justify-center gap-1.5 h-11 rounded-xl border border-ai-from/25 bg-white text-[12.5px] font-bold text-ai-ink cursor-pointer ${aiBusy ? 'opacity-60 pointer-events-none' : ''}`}>
                <ScanLine size={15} /> {aiBusy === 'scan' ? '읽는 중…' : '신청서 사진'}
                <input type="file" accept="image/*" className="hidden" disabled={!!aiBusy} onChange={onScanForm} />
              </label>
              <label className={`press flex items-center justify-center gap-1.5 h-11 rounded-xl border border-ai-from/25 bg-white text-[12.5px] font-bold text-ai-ink cursor-pointer ${aiBusy || !fFacility ? 'opacity-60 pointer-events-none' : ''}`}>
                <Users size={15} /> {aiBusy === 'list' ? '읽는 중…' : '참가자 명단 사진'}
                <input type="file" accept="image/*" className="hidden" disabled={!!aiBusy || !fFacility} onChange={onScanList} />
              </label>
            </div>
            {!fFacility && <p className="mt-1.5 text-[11px] text-ink-4">명단 사진은 운동장을 먼저 고른 뒤 쓸 수 있어요.</p>}
            <div className="mt-3 flex gap-2">
              <Input placeholder="예) 동아리 정기 연습, 학과 친선전" value={aiHint} onChange={e => setAiHint(e.target.value)} className="flex-1 min-w-0 h-11" />
              <Button variant="ai" className="shrink-0 h-11" loading={aiBusy === 'draft'} icon={<Sparkles size={15} />} onClick={runRentalDraft} aria-label={aiDraftModel ? '다시 작성' : 'AI로 작성'}>
                {aiDraftModel ? '다시 작성' : 'AI로 작성'}
              </Button>
            </div>
            {aiDraftModel && (
              <p className="mt-1.5 text-[11px] font-semibold text-ink-3">{aiDraftModel.startsWith('offline') ? 'AI 미연결 — 템플릿 문구를 넣었어요' : 'AI 초안 — 행사명·사유를 확인하세요'}</p>
            )}
          </Card>

          <Field label="단체명" required hint="예: 데이터과학부 / 축구동아리">
            <Input placeholder="소속 단체 또는 학과명" value={fTeamName} onChange={e => { setFTeamName(e.target.value); setFError(''); }} />
          </Field>

          <Field label="신청자 연락처" required hint="예: 010-1234-5678">
            <Input type="tel" inputMode="numeric" placeholder="010-XXXX-XXXX" value={fPhone} onChange={e => handlePhone(e.target.value)} />
          </Field>

          <div className="rounded-xl bg-amber-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-800 flex gap-2">
            <Clock size={15} className="shrink-0 mt-0.5" />
            <span>하루 최대 2시간까지, 사용 시간은 09:00 ~ 21:00까지예요.</span>
          </div>

          <Group label="대관신청일" required>
            <div className="flex gap-2">
              <Input type="date" min={today} value={fRentalDate} onChange={e => setFRentalDate(e.target.value)} className="flex-1 min-w-0" />
              <Button
                variant="secondary"
                icon={<CalendarIcon size={16} />}
                onClick={() => { setCalSelectedDate(fRentalDate || null); setScreen('calendar'); }}
                className="shrink-0 h-12"
              >
                예약현황
              </Button>
            </div>
          </Group>

          <Group label="대관신청시간" required hint="최대 2시간">
            <div className="flex items-center gap-2">
              <select className={selectCls} value={fStartTime} onChange={e => { setFStartTime(e.target.value); setFEndTime(''); }} aria-label="시작 시간">
                <option value="">시작</option>
                {TIME_SLOTS.slice(0, -1).map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <span className="text-ink-4 font-bold shrink-0">~</span>
              <select className={selectCls} value={fEndTime} onChange={e => setFEndTime(e.target.value)} disabled={!fStartTime} aria-label="종료 시간">
                <option value="">종료</option>
                {endOptions.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </Group>

          <Field label="행사명" required>
            <Input placeholder="행사 또는 활동 이름" value={fEventName} onChange={e => { setFEventName(e.target.value); setFError(''); }} />
          </Field>

          <Field label="신청사유" required>
            <Textarea rows={2} className="min-h-[72px]" placeholder="사용 목적 및 사유" value={fReason} onChange={e => { setFReason(e.target.value); setFError(''); }} />
          </Field>

          <Field label="소속학과/부서명" required>
            <Input placeholder="학과 또는 부서 이름" value={fDept} onChange={e => setFDept(e.target.value)} />
          </Field>

          <Field label="참가인원수" required>
            <Input type="number" inputMode="numeric" min={1} placeholder="명" value={fCount} onChange={e => setFCount(e.target.value)} />
          </Field>

          {fFacility && (
            <Group label={`참가자 입력 (최소 ${minParticipants}명)`} required hint="참가자의 학번과 이름을 적어 주세요. 1번은 신청자입니다.">
              <div className="space-y-2">
                {Array.from({ length: minParticipants }, (_, i) => {
                  const p = participants[i] ?? emptyParticipant();
                  const touched = p.no.length > 0 || p.name.trim().length > 0;
                  const noBad = p.no.length > 0 && !STUDENT_NO.test(p.no);
                  const nameMissing = touched && p.name.trim().length === 0;
                  const ok = participantOk(p);
                  return (
                    <div key={i}>
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-surface-3 text-ink-4 text-[11px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span>
                        <Input
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder={i === 0 ? '신청자 학번' : '학번'}
                          value={p.no}
                          onChange={e => handleParticipantChange(i, 'no', e.target.value)}
                          aria-label={`${i + 1}번 참가자 학번`}
                          aria-invalid={noBad}
                          className={`flex-[3] min-w-0 ${noBad ? '!border-danger' : ok ? '!border-ok' : ''}`}
                        />
                        <div className="flex-[2] min-w-0 relative">
                          <Input
                            autoComplete="off"
                            placeholder={i === 0 ? '신청자 이름' : '이름'}
                            value={p.name}
                            onChange={e => handleParticipantChange(i, 'name', e.target.value)}
                            aria-label={`${i + 1}번 참가자 이름`}
                            aria-invalid={nameMissing}
                            className={`${ok ? 'pr-9 !border-ok' : nameMissing ? '!border-danger' : ''}`}
                          />
                          {ok && (
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-emerald-100 text-ok flex items-center justify-center"><Check size={14} /></span>
                          )}
                        </div>
                      </div>
                      {noBad && <p className="text-xs mt-1 ml-8 text-danger font-semibold">학번은 숫자 6~10자리예요</p>}
                      {!noBad && nameMissing && <p className="text-xs mt-1 ml-8 text-danger font-semibold">이름을 적어 주세요</p>}
                    </div>
                  );
                })}
              </div>
            </Group>
          )}

          <Field label="참가자 명단 및 비고사항">
            <Textarea
              rows={4}
              placeholder={'이름, 학번 등 참가자 명단 또는 비고 사항을 입력하세요.\n예) 홍길동(20240001), 김철수(20240002)'}
              value={fNotes}
              onChange={e => setFNotes(e.target.value)}
            />
          </Field>

          {fError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 px-3.5 py-3 animate-fade-in">
              <AlertTriangle size={16} className="text-danger shrink-0 mt-0.5" />
              <p className="text-[13px] text-red-700 font-semibold">{fError}</p>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 px-4 pt-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom">
          <Button size="lg" full onClick={handleSubmit} disabled={isSuspended || !allParticipantsValid}>신청 제출</Button>
        </div>
      </div>
    );
  }

  // ── Screen: Sign ───────────────────────────────────────────────
  if (screen === 'sign' && selectedApp) {
    return (
      <div className="app-container min-h-screen pb-8">
        <TopBar title="서명" subtitle={selectedApp.facilityName} onBack={() => setScreen('appdetail')} />
        <div className="px-4 pt-4 space-y-3">
          <Card className="animate-fade-up">
            <h3 className="text-[15px] font-extrabold text-ink">서명 및 개인정보 이용 동의</h3>
            <p className="mt-1.5 text-[13px] text-ink-3 leading-relaxed">
              본인은 위의 내용으로 스포츠 시설 대관을 신청하며, 시설 이용 규정을 준수하고
              신청 정보가 시설 관리 목적으로 사용됨에 동의합니다.
            </p>
            <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-emerald-800 flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1"><Check size={13} /> 이용 규정 준수 동의</span>
              <span className="inline-flex items-center gap-1"><Check size={13} /> 개인정보 수집·이용 동의</span>
            </div>
          </Card>
          <Card className="animate-fade-up" style={{ animationDelay: '60ms' }}>
            <SignaturePad
              onSave={sig => {
                updateSportsApplication(selectedApp.id, { signatureDataUrl: sig });
                printPDF({ ...selectedApp, signatureDataUrl: sig }, sig);
                setSelectedApp(prev => prev ? { ...prev, signatureDataUrl: sig } : null);
                setApps(loadSportsApplications());
                toast({ title: '서명이 저장됐어요', body: '신청서 출력 창이 열려요', tone: 'success' });
              }}
              onCancel={() => setScreen('appdetail')}
            />
          </Card>
        </div>
      </div>
    );
  }

  // ── Screen: Return ────────────────────────────────────────────
  if (screen === 'return' && selectedApp) {
    const cps = RETURN_CHECKPOINTS[selectedApp.facilityId];
    const refs = getFacilityReturnRefs(selectedApp.facilityId);
    const taken = cps.filter(c => returnShots[c.id]).length;
    const allTaken = taken === cps.length;
    const review = setResult?.review;
    const fmtT = (iso: string) => new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const retakeFailed = () => {
      setReturnShots(prev => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(next)) if (v.verdict && !v.verdict.ok) delete next[k];
        return next;
      });
      setSetResult(null);
    };
    const shotInput = (cp: ReturnCheckpoint) => (
      <input
        type="file" accept="image/*" capture="environment" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void captureShot(cp, f); }}
      />
    );

    return (
      <div className="app-container flex flex-col min-h-screen">
        <TopBar title="시설 반납" subtitle={selectedApp.facilityName} onBack={() => setScreen('appdetail')} />
        <div className="flex-1 px-4 pt-4 space-y-3 pb-32">
          <Card className="animate-fade-up">
            <h3 className="text-[15px] font-extrabold text-ink">지정 위치 {cps.length}곳에서 한 장씩</h3>
            <p className="mt-1.5 text-[13px] text-ink-3 leading-relaxed">
              대관팀이 정한 자리에서 찍으면 AI가 기준 사진과 비교해요. {cps.length}곳 모두 통과해야 반납이 완료돼요.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[12px] font-bold text-ink-2 flex-wrap">
              <span className="px-2.5 h-7 inline-flex items-center rounded-full bg-surface-3">① 촬영 {taken}/{cps.length}</span>
              <ChevronRight size={12} className="text-ink-4" />
              <span className={`px-2.5 h-7 inline-flex items-center rounded-full ${setResult ? 'bg-surface-3' : 'bg-surface-2 text-ink-4'}`}>② AI 점검</span>
              <ChevronRight size={12} className="text-ink-4" />
              <span className={`px-2.5 h-7 inline-flex items-center rounded-full ${review === 'ai-passed' ? 'bg-emerald-50 text-emerald-700' : 'bg-surface-2 text-ink-4'}`}>③ 반납 완료</span>
            </div>
            <div className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-800 flex gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span><strong>현장에서 카메라로 직접 촬영</strong>해요. 갤러리 사진은 받지 않고, 촬영 시각과 위치가 함께 기록돼요.</span>
            </div>
          </Card>

          {cps.map((cp, i) => {
            const shot = returnShots[cp.id];
            const v = shot?.verdict;
            const ref = refs[cp.id];
            const busy = shotBusy === cp.id;
            return (
              <Card key={cp.id} className="animate-fade-up" style={{ animationDelay: `${60 + i * 40}ms` }}>
                <div className="flex items-start gap-3">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-extrabold shrink-0 ${shot ? 'bg-brand-500 text-white' : 'bg-surface-3 text-ink-2'}`}>{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14.5px] font-extrabold text-ink">{cp.label}</div>
                    <div className="mt-0.5 text-[12px] text-ink-3 leading-snug">{cp.hint}</div>
                    {ref && (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-surface-2 pr-2.5 overflow-hidden">
                        <img src={ref} alt={`${cp.label} 기준 사진`} className="w-16 h-11 object-cover" />
                        <span className="text-[11.5px] font-bold text-ink-3">기준 사진 · 이 구도로</span>
                      </div>
                    )}
                  </div>
                  {v && (
                    <Badge size="xs" color={v.ok ? '#059669' : '#dc2626'} bg={v.ok ? '#d1fae5' : '#fee2e2'} icon={v.ok ? <Check size={10} /> : <AlertTriangle size={10} />}>
                      {v.ok ? '통과' : '미통과'}
                    </Badge>
                  )}
                </div>

                {shot ? (
                  <div className="mt-3">
                    <div className="relative rounded-xl2 overflow-hidden">
                      <img src={shot.url} alt={`${cp.label} 반납 사진`} className="w-full object-cover bg-surface-3" style={{ maxHeight: 220 }} />
                      <label aria-label={`${cp.label} 다시 찍기`} className="press absolute top-2 right-2 h-9 px-3 rounded-full bg-ink/70 text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        <RotateCcw size={14} /> 다시 찍기
                        {shotInput(cp)}
                      </label>
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-[11.5px] font-semibold text-ink-3 flex-wrap">
                      <span className="inline-flex items-center gap-1"><Clock size={12} />촬영 {fmtT(shot.takenAt)}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} />
                        {shot.geo ? (shot.geo.onCampus ? `교내 위치 확인 ±${shot.geo.accuracy}m` : `교외 위치 ±${shot.geo.accuracy}m`) : '위치 미기록'}
                      </span>
                    </div>
                    {v && (
                      <div className={`mt-2 rounded-xl px-3 py-2.5 ${v.ok ? 'bg-emerald-50' : 'bg-red-50'}`}>
                        <div className="flex items-center justify-between text-[11.5px] font-bold text-ink-3">
                          <span>{!v.isFacilityPhoto ? '시설 사진이 아닌 것 같아요' : !v.matchesReference ? '기준 사진과 다른 자리예요' : v.damage ? '시설 훼손 의심' : v.ok ? '기준 사진과 같은 상태' : '정리가 더 필요해요'}</span>
                          <span>청결도 {v.cleanliness}점</span>
                        </div>
                        <p className="mt-1 text-[12.5px] text-ink-2 leading-relaxed">{v.summary}</p>
                        {v.issues.length > 0 && (
                          <ul className="mt-1 space-y-0.5">
                            {v.issues.map(x => <li key={x} className="flex items-start gap-2 text-[12px] text-red-800"><span className="mt-[6px] w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />{x}</li>)}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <label className={`press mt-3 flex items-center justify-center gap-2 rounded-xl2 cursor-pointer h-14 border-2 border-dashed ${busy ? 'border-line text-ink-4' : 'border-brand-200 bg-brand-50/40 text-brand-600'}`}>
                    <Camera size={18} />
                    <span className="text-[14px] font-extrabold">{busy ? '사진 처리 중…' : '카메라로 촬영'}</span>
                    {!busy && shotInput(cp)}
                  </label>
                )}
              </Card>
            );
          })}

          {setResult && (
            <Card
              className="animate-fade-up"
              style={{ background: review === 'ai-passed' ? '#ecfdf5' : review === 'ai-failed' ? '#fef2f2' : '#f8fafc' }}
            >
              <div className="flex items-start gap-2.5">
                <span className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${review === 'ai-passed' ? 'bg-emerald-600' : review === 'ai-failed' ? 'bg-red-600' : 'bg-slate-500'}`}>
                  {review === 'ai-passed' ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-extrabold text-ink">
                    {review === 'ai-passed' ? 'AI 점검 통과' : review === 'ai-failed' ? `AI 점검 미통과 · ${setResult.failedLabels.length}곳` : 'AI 미연결'}
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-ink-2 leading-relaxed">{setResult.headline}</p>
                  {review === 'ai-failed' && (
                    <p className="mt-1.5 text-[11.5px] text-ink-4">정리한 뒤 미통과 위치만 다시 찍으면 다시 점검해요. 그대로 제출하면 반납이 보류되고 대관팀이 확인하며, 훼손·방치가 확인되면 제재가 누적돼요.</p>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="sticky bottom-0 px-4 pt-3 pb-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom space-y-2">
          {!setResult && (
            <Button
              size="lg" full variant="ai" disabled={!allTaken || inspecting || !!shotBusy} loading={inspecting}
              icon={<Sparkles size={18} />} onClick={runReturnInspection}
            >
              {inspecting ? `AI 점검 중 ${inspectProgress[0]}/${inspectProgress[1]}` : allTaken ? `AI 점검 받기 (${cps.length}곳)` : `사진 ${cps.length - taken}장 더 필요`}
            </Button>
          )}
          {review === 'ai-passed' && (
            <Button size="lg" full color="#059669" icon={<ShieldCheck size={18} />} onClick={() => finishReturn('ai-passed')}>반납 완료</Button>
          )}
          {review === 'ai-failed' && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" variant="secondary" icon={<RotateCcw size={16} />} onClick={retakeFailed}>정리 후 다시 촬영</Button>
              <Button size="lg" color="#7c3aed" icon={<Users size={16} />} onClick={() => finishReturn('ai-failed')}>대관팀 확인 요청</Button>
            </div>
          )}
          {review === 'ai-unavailable' && (
            <Button size="lg" full color="#7c3aed" icon={<Users size={18} />} onClick={() => finishReturn('ai-unavailable')}>대관팀 확인 요청</Button>
          )}
        </div>
      </div>
    );
  }

  // ── Screen: App Detail ─────────────────────────────────────────
  if (screen === 'appdetail' && selectedApp) {
    const fac = SPORTS_FACILITIES.find(f => f.id === selectedApp.facilityId);
    const returned = selectedApp.status === '반납대기' || selectedApp.status === '반납완료';
    return (
      <div className="app-container min-h-screen pb-8">
        <TopBar title="신청 상세" subtitle={selectedApp.id} onBack={() => setScreen('myapps')} right={<StatusPill status={selectedApp.status} />} />
        <div className="px-4 pt-4 space-y-3">
          <Card className="animate-fade-up flex items-center gap-3">
            <span className="w-12 h-12 rounded-xl2 flex items-center justify-center text-2xl shrink-0" style={{ background: fac?.bg ?? '#f1f5f9' }}>{fac?.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-extrabold text-ink tracking-tight truncate">{selectedApp.facilityName}</p>
              <p className="mt-0.5 text-xs text-ink-3 flex items-center gap-2">
                <span className="inline-flex items-center gap-1"><CalendarIcon size={12} />{selectedApp.rentalDate}</span>
                <span className="inline-flex items-center gap-1"><Clock size={12} />{selectedApp.rentalStartTime}~{selectedApp.rentalEndTime}</span>
              </p>
            </div>
            <StatusPill status={selectedApp.status} />
          </Card>

          <Card padded={false} className="px-4 py-1.5 animate-fade-up" style={{ animationDelay: '40ms' }}>
            <Row label="신청일자" value={selectedApp.applicationDate} />
            <Row label="신청자" value={selectedApp.applicantName} />
            <Row label="연락처" value={selectedApp.applicantPhone} />
            <Row label="단체명" value={selectedApp.teamName} />
            <Row label="소속 학과/부서" value={selectedApp.department} />
            <Row label="대관 신청일" value={selectedApp.rentalDate} />
            <Row label="대관 시간" value={`${selectedApp.rentalStartTime} ~ ${selectedApp.rentalEndTime}`} />
            <Row label="행사명" value={selectedApp.eventName} />
            <Row label="신청사유" value={selectedApp.reason} />
            <Row label="참가인원" value={`${selectedApp.participantCount}명`} />
            {selectedApp.participantNotes && (
              <div className="py-2.5">
                <p className="text-[12.5px] font-semibold text-ink-4 mb-1">참가자 명단 및 비고</p>
                <p className="text-[13.5px] text-ink whitespace-pre-wrap leading-relaxed">{selectedApp.participantNotes}</p>
              </div>
            )}
          </Card>

          {selectedApp.status === '승인' && (
            <div className="space-y-2 animate-fade-up" style={{ animationDelay: '80ms' }}>
              <Button size="lg" full color="#059669" icon={<PenLine size={18} />} onClick={() => setScreen('sign')}>
                서명 후 신청서 출력 (PDF)
              </Button>
              {selectedApp.signatureDataUrl && (
                <Button variant="outline" full icon={<Printer size={16} />} onClick={() => printPDF(selectedApp, selectedApp.signatureDataUrl!)}>
                  서명된 신청서 다시 출력
                </Button>
              )}
              <Button size="lg" full color="#7c3aed" icon={<Camera size={18} />} onClick={() => setScreen('return')}>
                시설 반납하기
              </Button>
            </div>
          )}

          {selectedApp.status === '대기' && (
            <p className="text-center text-[12.5px] text-ink-4 px-4">관리팀 승인 후 서명·출력과 반납이 가능해요</p>
          )}

          {returned && (
            <Card className="animate-fade-up" style={{ animationDelay: '80ms' }}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[13.5px] font-extrabold text-ink">반납 사진</p>
                {selectedApp.returnReview && (
                  <Badge size="xs"
                    color={selectedApp.returnReview === 'ai-passed' ? '#059669' : selectedApp.returnReview === 'ai-failed' ? '#dc2626' : '#64748b'}
                    bg={selectedApp.returnReview === 'ai-passed' ? '#d1fae5' : selectedApp.returnReview === 'ai-failed' ? '#fee2e2' : '#e2e8f0'}
                    icon={<Sparkles size={10} />}>
                    {selectedApp.returnReview === 'ai-passed' ? 'AI 점검 통과' : selectedApp.returnReview === 'ai-failed' ? 'AI 점검 미통과' : 'AI 미연결'}
                  </Badge>
                )}
              </div>
              {selectedApp.returnPhotos && selectedApp.returnPhotos.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  {selectedApp.returnPhotos.map(ph => (
                    <div key={ph.checkpointId} className="relative rounded-xl overflow-hidden bg-surface-3">
                      <img src={ph.url} alt={`${ph.label} 반납 사진`} className="w-full h-24 object-cover" />
                      <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-ink/70 text-white text-[11px] font-bold">
                        {ph.verdict && <span className={`w-1.5 h-1.5 rounded-full ${ph.verdict.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />}
                        {ph.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : selectedApp.returnPhotoUrl ? (
                <img src={selectedApp.returnPhotoUrl} alt="반납 현장 사진" className="w-full rounded-xl object-cover mb-2.5 bg-surface-3" style={{ maxHeight: 200 }} />
              ) : null}
              <div
                className="text-[12.5px] font-bold px-3 py-2.5 rounded-xl text-center"
                style={{ background: STATUS_CFG[selectedApp.status].bg, color: STATUS_CFG[selectedApp.status].color }}
              >
                {selectedApp.status === '반납완료'
                  ? (selectedApp.returnAutoApproved ? 'AI 점검 통과 · 반납 완료' : '반납 완료')
                  : selectedApp.returnReview === 'ai-failed' ? '반납 보류 · 대관팀 확인 중' : '대관팀 확인 대기 중'}
              </div>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // ── Screen: My Apps ────────────────────────────────────────────
  if (screen === 'myapps') {
    const sorted = [...myApps].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
    return (
      <div className="app-container min-h-screen pb-8">
        <TopBar
          title="내 신청 내역"
          subtitle={`총 ${sorted.length}건`}
          onBack={() => setScreen('calendar')}
          right={<PenaltyButton count={userPenalties.length} onClick={() => setScreen('penalties')} />}
        />
        <div className="px-4 pt-4">
          {sorted.length === 0 ? (
            <EmptyState
              icon={<Inbox size={28} />}
              title="신청 내역이 없어요"
              desc="캘린더에서 날짜를 고르고 대관을 신청해보세요"
              action={<Button icon={<Plus size={16} />} onClick={() => openApply()}>대관 신청</Button>}
            />
          ) : (
            <div className="space-y-2.5">
              {sorted.map((app, i) => {
                const fac = SPORTS_FACILITIES.find(f => f.id === app.facilityId);
                return (
                  <Card
                    key={app.id}
                    interactive
                    role="button"
                    tabIndex={0}
                    onClick={() => { setSelectedApp(app); setScreen('appdetail'); }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedApp(app); setScreen('appdetail'); } }}
                    className="animate-fade-up"
                    style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: fac?.bg ?? '#f1f5f9' }}>{fac?.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[14.5px] font-extrabold text-ink truncate">{app.facilityName}</p>
                          <StatusPill status={app.status} size="xs" />
                        </div>
                        <p className="mt-0.5 text-xs text-ink-3 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1"><CalendarIcon size={12} />{app.rentalDate}</span>
                          <span className="inline-flex items-center gap-1"><Clock size={12} />{app.rentalStartTime}~{app.rentalEndTime}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-4 truncate">{app.eventName}</p>
                        {app.status === '승인' && !app.signatureDataUrl && (
                          <Badge className="mt-2" color="#059669" bg="#d1fae5" icon={<PenLine size={11} />}>서명 후 출력 가능</Badge>
                        )}
                        {app.status === '반납대기' && (
                          app.returnReview === 'ai-failed'
                            ? <Badge className="mt-2" color="#dc2626" bg="#fee2e2" icon={<AlertTriangle size={11} />}>반납 보류 · 대관팀 확인</Badge>
                            : <Badge className="mt-2" color="#7c3aed" bg="#f5f3ff" icon={<Clock size={11} />}>대관팀 확인 대기중</Badge>
                        )}
                        {app.status === '반납완료' && app.returnAutoApproved && (
                          <Badge className="mt-2" color="#059669" bg="#d1fae5" icon={<ShieldCheck size={11} />}>AI 점검 통과</Badge>
                        )}
                      </div>
                      <ChevronRight size={18} className="text-ink-4 shrink-0 self-center" />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Screen: Calendar (default) ─────────────────────────────────
  return (
    <div className="app-container flex flex-col min-h-screen">
      <TopBar
        title="스포츠 시설 대관"
        subtitle="풋살장 · 테니스장 예약 현황"
        onBack={onBack}
        right={
          <>
            <PenaltyButton count={userPenalties.length} onClick={() => setScreen('penalties')} />
            <IconButton label="내 신청 내역" onClick={() => setScreen('myapps')}><FileText size={21} /></IconButton>
          </>
        }
      />

      <div className="flex-1 pb-28">
        {isSuspended && (
          <div className="mx-4 mt-3 flex items-center gap-2.5 rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-[12.5px] font-semibold text-red-700">
            <ShieldAlert size={15} className="shrink-0" />이용정지 상태예요 — 대관 신청이 제한돼요
          </div>
        )}

        {/* Facility filter */}
        <div className="flex flex-wrap gap-1.5 px-4 pt-3 pb-1">
          <Chip active={calFacilityFilter === 'ALL'} onClick={() => setCalFacilityFilter('ALL')} color={PRIMARY}>전체</Chip>
          {SPORTS_FACILITIES.map(f => (
            <Chip key={f.id} active={calFacilityFilter === f.id} onClick={() => setCalFacilityFilter(f.id)} color={f.color}>
              {f.emoji} {f.name}
            </Chip>
          ))}
        </div>

        {/* Month navigation */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <IconButton label="이전 달" onClick={prevMonth}><ChevronLeft size={22} /></IconButton>
          <span className="text-[17px] font-extrabold text-ink tracking-tight">{monthLabel}</span>
          <IconButton label="다음 달" onClick={nextMonth}><ChevronRight size={22} /></IconButton>
        </div>

        {/* Calendar grid */}
        <div className="px-4">
          <Card padded={false} className="overflow-hidden animate-fade-up">
            <div className="grid grid-cols-7">
              {DOW.map((d, i) => (
                <div key={d} className={`py-2 text-center text-[11.5px] font-bold ${i === 0 ? 'text-danger' : i === 6 ? 'text-brand-500' : 'text-ink-3'}`}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 border-t border-line">
              {Array.from({ length: totalCells }, (_, i) => {
                const dayNum = i - firstDow + 1;
                if (dayNum < 1 || dayNum > daysInMonth) {
                  return <div key={i} className="h-[52px] border-b border-line/60" />;
                }
                const dateStr = `${calYear}-${String(calMonth + 1).padStart(2,'0')}-${String(dayNum).padStart(2,'0')}`;
                const dots = reservedDates[dateStr] ?? [];
                const isToday = dateStr === today;
                const isPast = dateStr < today;
                const isSelected = dateStr === calSelectedDate;
                const dow = (firstDow + dayNum - 1) % 7;

                return (
                  <button
                    key={i}
                    onClick={() => setCalSelectedDate(prev => prev === dateStr ? null : dateStr)}
                    aria-pressed={isSelected}
                    aria-label={`${calMonth + 1}월 ${dayNum}일${dots.length ? ` 예약 ${dots.length}건` : ''}`}
                    className={`press h-[52px] flex flex-col items-center pt-1.5 border-b border-line/60 relative transition ${isSelected ? 'bg-brand-50' : isPast ? 'bg-surface-2' : 'bg-white'}`}
                  >
                    <span
                      className={`w-7 h-7 flex items-center justify-center rounded-full text-[12.5px] font-bold ${isSelected && !isToday ? 'ring-2 ring-brand-500' : ''}`}
                      style={
                        isToday
                          ? { background: PRIMARY, color: 'white' }
                          : { color: isPast ? '#cbd5e1' : dow === 0 ? '#ef4444' : dow === 6 ? '#3b82f6' : '#1e293b' }
                      }
                    >
                      {dayNum}
                    </span>
                    <span className="flex gap-0.5 mt-1 justify-center">
                      {dots.slice(0, 3).map((d, j) => (
                        <span key={j} className="w-1.5 h-1.5 rounded-full" style={{ background: d.fac.color }} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Legend */}
          <div className="mt-2.5 flex gap-3 flex-wrap px-1">
            {SPORTS_FACILITIES.map(f => (
              <span key={f.id} className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-3 font-semibold">
                <span className="w-2 h-2 rounded-full" style={{ background: f.color }} />{f.name}
              </span>
            ))}
          </div>
        </div>

        {/* Selected date panel */}
        {calSelectedDate ? (
          <section className="px-4 mt-5 animate-fade-up">
            <SectionTitle action={<Button size="sm" icon={<Plus size={14} />} onClick={() => openApply(calSelectedDate)} disabled={isSuspended}>이 날 신청</Button>}>
              {calSelectedDate} 예약 현황
            </SectionTitle>
            <Card padded={false} className="overflow-hidden">
              {selectedDateApps.length === 0 ? (
                <div className="px-4 py-7 text-center">
                  <p className="text-[13.5px] font-bold text-ink">예약이 없어요</p>
                  <p className="mt-0.5 text-xs text-ink-4">이 날은 바로 신청할 수 있어요</p>
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {selectedDateApps.map(a => {
                    const fac = SPORTS_FACILITIES.find(f => f.id === a.facilityId)!;
                    return (
                      <div key={a.id} className="px-4 py-3 flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ background: fac.bg }}>{fac.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-bold text-ink truncate">{fac.name}</p>
                          <p className="text-xs text-ink-3 truncate">{a.rentalStartTime}~{a.rentalEndTime} · {a.eventName}</p>
                        </div>
                        <StatusPill status={a.status} size="xs" />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </section>
        ) : (
          <p className="mt-4 text-center text-[12.5px] text-ink-4">날짜를 누르면 예약 현황을 볼 수 있어요</p>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] z-30 px-4 pt-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom">
        <Button size="lg" full icon={<Plus size={18} />} onClick={() => openApply()} disabled={isSuspended}>대관 신청</Button>
      </div>
    </div>
  );
}
