/**
 * AI 사진 신고 — 1 촬영 → 2 분석 → 3 확인·접수 → 완료
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, QrCode, RefreshCw, Sparkles, X } from 'lucide-react';
import { AiBadge, Button, Card, Field, Input, Segmented, Textarea, TopBar } from '../../components/ui';
import { analyzeReportPhoto, compressImage, findDuplicates, aiAvailable, type DuplicateMatch } from '../../ai';
import { loadReports, mergeDuplicate } from '../../data/store';
import { toast } from '../../lib/notify';
import type { AiAnalysis, DepartmentId, GeoFix, IssueCategory, IssueReport, Priority } from '../../data/types';
import type { QrContext } from '../../utils/qr';
import {
  BuildingPicker, BuildingPickerButton, CategoryChips, ConfidenceMeter, DepartmentGrid, DuplicateSheet, HazardChips, LocationSuggest, StepIndicator, SuccessScreen,
} from './components';
import { buildReport, buildingOf, PRIORITY_OPTIONS, readFileAsDataUrl, submitReport } from './utils';

interface Props {
  userName: string;
  qr: QrContext | null;
  initialBuildingId?: string;
  onCancel: () => void;
  onMyReports: () => void;
  onHome: () => void;
}

type Stage = 'capture' | 'analyzing' | 'confirm' | 'done';
const STEPS = ['촬영', '분석', '확인'];
const STATUS_LINES = ['사진 속 시설 확인 중…', '분류·담당 부서 판단 중…', '비슷한 신고 찾는 중…'];

interface FormState {
  title: string; description: string; category: IssueCategory | ''; department: DepartmentId | ''; priority: Priority;
}

export default function AiReportFlow({ userName, qr, initialBuildingId, onCancel, onMyReports, onHome }: Props) {
  const [stage, setStage] = useState<Stage>('capture');
  const [photo, setPhoto] = useState('');
  const [memo, setMemo] = useState('');
  const [buildingId, setBuildingId] = useState(qr?.buildingId ?? initialBuildingId ?? '');
  const [floor, setFloor] = useState(qr?.floor ?? '');
  const [location, setLocation] = useState(qr?.location ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [reading, setReading] = useState(false);
  /** GPS 추천으로 고른 건물과 그때의 측위값 — 접수 시 같은 건물이면 geo로 저장 */
  const [geoPick, setGeoPick] = useState<{ buildingId: string; fix: GeoFix } | null>(null);
  const applyGeo = (id: string, fix: GeoFix) => { setBuildingId(id); setGeoPick({ buildingId: id, fix }); };

  const [statusIdx, setStatusIdx] = useState(0);
  const [analysis, setAnalysis] = useState<(AiAnalysis & { isFacilityIssue: boolean }) | null>(null);
  const [form, setForm] = useState<FormState>({ title: '', description: '', category: '', department: '', priority: 'medium' });
  const [dups, setDups] = useState<DuplicateMatch[]>([]);
  const [dupOpen, setDupOpen] = useState(false);
  const [dupDecided, setDupDecided] = useState(false);
  const [busy, setBusy] = useState(false);

  const [result, setResult] = useState<{ variant: 'new' | 'merged'; report: IssueReport; mergedCount?: number } | null>(null);
  const cancelRef = useRef(false);

  // 분석 중 상태 문구 회전
  useEffect(() => {
    if (stage !== 'analyzing') return;
    const t = setInterval(() => setStatusIdx(i => (i + 1) % STATUS_LINES.length), 1100);
    return () => clearInterval(t);
  }, [stage]);

  const building = buildingId ? buildingOf(buildingId) : undefined;

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReading(true);
    try {
      setPhoto(await compressImage(file));
    } catch {
      try { setPhoto(await readFileAsDataUrl(file)); }
      catch { toast({ title: '사진을 불러오지 못했어요', body: '다른 사진으로 다시 시도해주세요', tone: 'danger' }); }
    } finally {
      setReading(false);
    }
  };

  const runAnalysis = async () => {
    if (!photo) return;
    cancelRef.current = false;
    setStatusIdx(0);
    setStage('analyzing');
    const minWait = new Promise(r => setTimeout(r, 2600));
    const a: (AiAnalysis & { isFacilityIssue: boolean }) | null = await analyzeReportPhoto(photo, {
      buildingName: building?.name, floor: floor || undefined, location: location || undefined, userNote: memo || undefined,
    }).catch(() => null);
    const found: DuplicateMatch[] = await findDuplicates(
      { title: a?.title || memo, description: a?.description || memo, category: a?.category ?? '', buildingId, location: location || undefined },
      loadReports(),
    ).catch(() => []);
    await minWait;
    if (cancelRef.current) return;

    if (!a) {
      toast({ title: 'AI 분석에 실패했어요', body: '내용을 직접 입력해 접수할 수 있어요', tone: 'warning' });
      setForm({ title: memo.slice(0, 40), description: memo, category: '', department: '', priority: 'medium' });
    } else {
      setForm({ title: a.title, description: a.description, category: a.category, department: a.department, priority: a.priority });
      if (a.model === 'offline-heuristic') toast({ title: 'AI 미연결 상태', body: '메모 기반 규칙으로 추정했어요', tone: 'info' });
    }
    setAnalysis(a);
    setDups(found);
    setDupDecided(false);
    setStage('confirm');
  };

  const canSubmit = form.title.trim().length > 0 && !!form.department && (form.department === 'general' || !!buildingId);

  const doSubmit = () => {
    if (!canSubmit || !form.department) return;
    setBusy(true);
    const aiMeta: AiAnalysis | undefined = analysis ? {
      title: analysis.title, description: analysis.description, category: analysis.category, department: analysis.department,
      priority: analysis.priority, confidence: analysis.confidence, hazards: analysis.hazards, model: analysis.model, analyzedAt: analysis.analyzedAt,
    } : undefined;
    const report = buildReport({
      reporter: userName,
      title: form.title,
      description: form.description,
      category: form.category,
      department: form.department,
      buildingId: form.department === 'general' && !buildingId ? '' : buildingId,
      location, floor,
      priority: form.priority,
      imageUrl: photo,
      source: qr ? 'qr' : 'ai',
      aiAnalysis: aiMeta,
      geo: geoPick && geoPick.buildingId === buildingId ? geoPick.fix : undefined,
    });
    submitReport(report);
    toast({ title: '신고가 접수됐어요', body: report.title, tone: 'success' });
    setBusy(false);
    setDupOpen(false);
    setResult({ variant: 'new', report });
    setStage('done');
  };

  const onSubmitTap = () => {
    if (!canSubmit) return;
    if (dups.length > 0 && !dupDecided) { setDupOpen(true); return; }
    doSubmit();
  };

  const doMerge = (m: DuplicateMatch) => {
    setBusy(true);
    mergeDuplicate(m.report.id, userName, memo || form.title);
    const merged = loadReports().find(r => r.id === m.report.id) ?? m.report;
    setBusy(false);
    setDupOpen(false);
    toast({ title: '기존 신고에 합쳐졌어요', tone: 'ai' });
    setResult({ variant: 'merged', report: merged, mergedCount: (merged.duplicateCount ?? 1) + 1 });
    setStage('done');
  };

  // ── 완료 ──
  if (stage === 'done' && result) {
    return <SuccessScreen variant={result.variant} report={result.report} mergedCount={result.mergedCount} onMyReports={onMyReports} onHome={onHome} />;
  }

  // ── 2 분석 중 ──
  if (stage === 'analyzing') {
    return (
      <div className="app-container flex flex-col min-h-screen bg-ink">
        <TopBar inverted title="AI 분석 중" onBack={() => { cancelRef.current = true; setStage('capture'); }} />
        <StepIndicatorDark current={1} />
        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-16">
          <div className="relative w-full max-w-[320px] aspect-[4/3] rounded-xl3 overflow-hidden shadow-float ring-1 ring-white/15">
            <img src={photo} alt="분석 중인 사진" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40" />
            <div className="absolute left-0 right-0 h-[3px] animate-scan" style={{ background: 'linear-gradient(90deg, transparent, #a78bfa, #60a5fa, transparent)', boxShadow: '0 0 18px 4px rgba(124,58,237,.55)' }} />
            <span className="absolute left-3 top-3"><AiBadge label={aiAvailable() ? 'Gemini 분석' : '규칙 기반 추정'} size="sm" /></span>
          </div>
          <div className="mt-8 flex items-center gap-2 text-white">
            <Sparkles size={18} className="text-violet-300 animate-pulse" />
            <p key={statusIdx} className="text-[16px] font-bold animate-fade-up">{STATUS_LINES[statusIdx]}</p>
          </div>
          <p className="mt-2 text-[12.5px] text-white/60">보통 5초 안에 끝나요</p>
          <div className="mt-6 w-full max-w-[320px] space-y-2">
            {[0, 1, 2].map(i => (
              <div key={i} className="h-10 rounded-xl bg-white/10 skeleton" style={{ opacity: .35, width: `${100 - i * 15}%` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── 3 확인 ──
  if (stage === 'confirm') {
    const offline = analysis?.model === 'offline-heuristic';
    return (
      <div className="app-container flex flex-col min-h-screen">
        <TopBar title="내용 확인" subtitle="AI가 작성한 내용을 수정할 수 있어요" onBack={() => setStage('capture')} right={<AiBadge label={offline ? '규칙 기반' : 'AI 작성'} size="sm" />} />
        <StepIndicator steps={STEPS} current={2} />
        <div className="flex-1 px-4 py-4 space-y-4 pb-6">
          <Card padded={false} className="overflow-hidden">
            <div className="flex gap-3 p-3">
              <img src={photo} alt="신고 사진" className="w-[88px] h-[88px] rounded-xl object-cover bg-surface-3 shrink-0" />
              <div className="flex-1 min-w-0">
                {analysis ? (
                  <ConfidenceMeter confidence={analysis.confidence} offline={!!offline} notFacility={!analysis.isFacilityIssue} />
                ) : (
                  <p className="text-[13px] text-ink-3 bg-surface-3 rounded-lg px-2.5 py-2">AI 분석에 실패해 직접 입력이 필요해요.</p>
                )}
              </div>
            </div>
            {analysis && analysis.hazards.length > 0 && (
              <div className="px-3 pb-3">
                <p className="text-[11.5px] font-bold text-ink-4 mb-1.5">감지된 위험 요소</p>
                <HazardChips hazards={analysis.hazards} />
              </div>
            )}
          </Card>

          <Field label="제목" required>
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="예) 3층 복도 천장 누수" maxLength={40} />
          </Field>
          <Field label="상세 설명">
            <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="보이는 현상과 위험성을 적어주세요" />
          </Field>
          <Field label="담당 부서" required>
            <DepartmentGrid value={form.department} onChange={d => setForm(f => ({ ...f, department: d }))} />
          </Field>
          <Field label="문제 유형">
            <CategoryChips value={form.category} onChange={c => setForm(f => ({ ...f, category: c }))} />
          </Field>
          <Field label="긴급도">
            <Segmented options={PRIORITY_OPTIONS} value={form.priority} onChange={v => setForm(f => ({ ...f, priority: v }))} color={form.priority === 'high' ? '#dc2626' : form.priority === 'low' ? '#6b7280' : '#d97706'} />
          </Field>
          <Field label="위치" required={form.department !== 'general'} hint={form.department === 'general' ? '야외·도로는 건물 없이 접수할 수 있어요' : undefined}>
            <div className="space-y-2">
              <BuildingPickerButton value={buildingId} onClick={() => setPickerOpen(true)} allowOutdoor={form.department === 'general'} />
              <div className="flex gap-2">
                <Input value={floor} onChange={e => setFloor(e.target.value)} placeholder="층 (예: 3F)" className="w-[110px]" />
                <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="상세 위치 (예: 복도 303호 앞)" />
              </div>
            </div>
          </Field>
        </div>
        <div className="sticky bottom-0 px-4 pt-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom">
          <Button size="lg" full onClick={onSubmitTap} disabled={!canSubmit} loading={busy}>
            {dups.length > 0 && !dupDecided ? `비슷한 신고 ${dups.length}건 확인 후 접수` : '신고 접수하기'}
          </Button>
        </div>

        <BuildingPicker open={pickerOpen} onClose={() => setPickerOpen(false)} value={buildingId} onSelect={setBuildingId} allowOutdoor={form.department === 'general'} />
        <DuplicateSheet
          open={dupOpen}
          matches={dups}
          busy={busy}
          onClose={() => setDupOpen(false)}
          onMerge={doMerge}
          onNew={() => { setDupDecided(true); setDupOpen(false); doSubmit(); }}
        />
      </div>
    );
  }

  // ── 1 촬영 ──
  return (
    <div className="app-container flex flex-col min-h-screen">
      <TopBar title="사진으로 신고" subtitle="AI가 분류·제목·긴급도를 대신 작성해요" onBack={onCancel} right={<AiBadge label="AI" size="sm" />} />
      <StepIndicator steps={STEPS} current={0} />
      <div className="flex-1 px-4 py-4 space-y-4">
        {qr && (
          <div className="flex items-center gap-2.5 rounded-xl2 bg-ink text-white px-3.5 py-3 animate-fade-up">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><QrCode size={18} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-white/60">QR 스티커 위치</p>
              <p className="text-[13.5px] font-bold truncate">{[qr.buildingName, qr.floor, qr.location].filter(Boolean).join(' ')}</p>
            </div>
          </div>
        )}

        {photo ? (
          <div className="relative rounded-xl3 overflow-hidden shadow-card animate-fade-up">
            <img src={photo} alt="선택한 사진" className="w-full max-h-[300px] object-cover bg-surface-3" />
            <button onClick={() => setPhoto('')} aria-label="사진 제거" className="press absolute top-3 right-3 w-9 h-9 rounded-full bg-ink/70 text-white flex items-center justify-center backdrop-blur"><X size={18} /></button>
            <label className="press absolute bottom-3 right-3 h-9 px-3 rounded-full bg-white/90 text-ink text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer backdrop-blur">
              <RefreshCw size={14} /> 다시 찍기
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
            </label>
          </div>
        ) : (
          <label className={`relative block w-full rounded-xl3 border-2 border-dashed border-brand-200 bg-brand-50/60 cursor-pointer press animate-fade-up ${reading ? 'pointer-events-none' : ''}`}>
            <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
              <span className="relative w-20 h-20 rounded-full ai-gradient text-white flex items-center justify-center shadow-float">
                <span className="absolute inset-0 rounded-full ai-gradient opacity-40 animate-pulse-ring" />
                {reading ? <RefreshCw size={30} className="animate-spin" /> : <Camera size={34} />}
              </span>
              <p className="mt-5 text-[17px] font-extrabold text-ink">{reading ? '사진 준비 중…' : '문제가 보이게 찍어주세요'}</p>
              <p className="mt-1 text-[13px] text-ink-3 leading-relaxed">탭하면 카메라가 열려요<br />주변이 함께 보이면 AI가 더 정확하게 판단해요</p>
            </div>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
          </label>
        )}
        {!photo && !reading && (
          <label className="press flex items-center justify-center gap-2 h-11 rounded-xl border border-line bg-white text-[13.5px] font-bold text-ink-2 cursor-pointer">
            <ImagePlus size={18} className="text-ink-3" /> 앨범에서 선택
            <input type="file" accept="image/*" className="hidden" onChange={onFile} />
          </label>
        )}

        <Field label="한 줄 메모" hint="적어두면 AI 분석 정확도가 높아져요">
          <Input value={memo} onChange={e => setMemo(e.target.value)} placeholder="어디가 어떻게 문제인가요? (선택)" maxLength={80} />
        </Field>

        <Field label="위치" hint={qr ? 'QR 스티커 정보로 채워졌어요. 다르면 수정하세요' : '건물을 알려주시면 비슷한 신고를 함께 찾아요'}>
          <div className="space-y-2">
            {!qr && <LocationSuggest value={buildingId} onApply={applyGeo} onPickOther={() => setPickerOpen(true)} />}
            <BuildingPickerButton value={buildingId} onClick={() => setPickerOpen(true)} locked={!!qr} />
            <div className="flex gap-2">
              <Input value={floor} onChange={e => setFloor(e.target.value)} placeholder="층 (예: 3F)" className="w-[110px]" />
              <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="상세 위치 (예: 복도 303호 앞)" />
            </div>
          </div>
        </Field>
      </div>

      <div className="sticky bottom-0 px-4 pt-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom">
        <Button variant="ai" size="lg" full icon={<Sparkles size={18} />} disabled={!photo || reading} onClick={runAnalysis}>AI 분석 시작</Button>
      </div>

      <BuildingPicker open={pickerOpen} onClose={() => setPickerOpen(false)} value={buildingId} onSelect={setBuildingId} />
    </div>
  );
}

function StepIndicatorDark({ current }: { current: number }) {
  return (
    <div className="px-4 pt-3 pb-1">
      <div className="flex gap-1.5">
        {STEPS.map((_, i) => (
          <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= current ? '#a78bfa' : 'rgba(255,255,255,.15)' }} />
        ))}
      </div>
      <div className="flex justify-between mt-1.5">
        {STEPS.map((s, i) => (
          <span key={s} className={`text-[11px] ${i === current ? 'font-extrabold text-violet-300' : 'font-semibold text-white/40'}`}>{i + 1}. {s}</span>
        ))}
      </div>
    </div>
  );
}
