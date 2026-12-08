/**
 * 직접 작성 신고 폼 — 기존 필드 유지 + 입력 중 AI 추천 스트립 + 접수 전 중복 확인
 */
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Camera, X, Sparkles, ScanLine } from 'lucide-react';
import { Button, Field, Input, Segmented, Textarea, TopBar } from '../../components/ui';
import { classifyText, compressImage, findDuplicates, analyzeReportPhoto, extractReportFromImage, aiAvailable, type DuplicateMatch } from '../../ai';
import { loadReports, mergeDuplicate } from '../../data/store';
import { toast } from '../../lib/notify';
import type { DepartmentId, GeoFix, IssueCategory, IssueReport, Priority } from '../../data/types';
import {
  AiSuggestionStrip, BuildingPicker, BuildingPickerButton, CategoryChips, DepartmentGrid, DuplicateSheet, LocationSuggest, SuccessScreen,
} from './components';
import { buildReport, buildingOf, PRIORITY_OPTIONS, readFileAsDataUrl, submitReport, zoneOf } from './utils';

interface Props {
  userName: string;
  initialBuildingId?: string;
  onCancel: () => void;
  onMyReports: () => void;
  onHome: () => void;
}

type Suggestion = { category: IssueCategory; department: DepartmentId; priority: Priority };

export default function ManualReportForm({ userName, initialBuildingId, onCancel, onMyReports, onHome }: Props) {
  const [department, setDepartment] = useState<DepartmentId | ''>('');
  const [category, setCategory] = useState<IssueCategory | ''>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [buildingId, setBuildingId] = useState(initialBuildingId ?? '');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [photo, setPhoto] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [geoPick, setGeoPick] = useState<{ buildingId: string; fix: GeoFix } | null>(null);
  const applyGeo = (id: string, fix: GeoFix) => { setBuildingId(id); setGeoPick({ buildingId: id, fix }); };

  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [dismissedFor, setDismissedFor] = useState('');

  const [dups, setDups] = useState<DuplicateMatch[]>([]);
  const [dupOpen, setDupOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [result, setResult] = useState<{ variant: 'new' | 'merged'; report: IssueReport; mergedCount?: number } | null>(null);

  // 입력 중 실시간 분류 제안 (400ms 디바운스)
  const text = `${title} ${description}`.trim();
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.length < 4) { setSuggestion(null); return; }
      const s = classifyText(text);
      setSuggestion({ category: s.category, department: s.department, priority: s.priority });
    }, text.length < 4 ? 0 : 400);
    return () => clearTimeout(t);
  }, [text]);

  const suggestionKey = suggestion ? `${suggestion.department}|${suggestion.category}|${suggestion.priority}` : '';
  const showSuggestion = !!suggestion && dismissedFor !== suggestionKey
    && (suggestion.department !== department || suggestion.category !== category || suggestion.priority !== priority);

  const building = buildingId ? buildingOf(buildingId) : undefined;
  const zone = building ? zoneOf(building.zone) : undefined;
  const needsBuilding = department !== '' && department !== 'general';
  const canSubmit = title.trim().length > 0 && !!department && (!needsBuilding || !!buildingId);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { setPhoto(await compressImage(file)); }
    catch {
      try { setPhoto(await readFileAsDataUrl(file)); }
      catch { toast({ title: '사진을 불러오지 못했어요', tone: 'danger' }); }
    }
  };

  /** 종이 신고서·손글씨 메모·메신저 캡처 사진 → 필드 자동 입력 */
  const onDocFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!aiAvailable()) { toast({ title: 'AI 미연결', body: '문서 사진 읽기는 AI 연결 시에만 가능해요. 직접 입력해 주세요.', tone: 'info' }); return; }
    setScanning(true);
    try {
      const dataUrl = await compressImage(file, 1600, 0.85).catch(() => readFileAsDataUrl(file));
      const ex = await extractReportFromImage(dataUrl);
      if (!ex || (!ex.title && !ex.rawText)) { toast({ title: '글자를 읽지 못했어요', body: '더 밝고 선명하게 찍어 다시 시도해 주세요', tone: 'danger' }); return; }
      if (ex.title) setTitle(ex.title);
      if (ex.description) setDescription(ex.description);
      setDepartment(ex.department); setCategory(ex.category); setPriority(ex.priority);
      if (ex.department !== 'general' && ex.buildingId) setBuildingId(ex.buildingId);
      const loc = [ex.floor, ex.location].filter(Boolean).join(' ');
      if (loc) setLocation(loc);
      setDismissedFor(`${ex.department}|${ex.category}|${ex.priority}`);
      setScanNote(`문서에서 읽음${ex.buildingName && !ex.buildingId ? ` · 건물 "${ex.buildingName}" 은 직접 선택` : ''}${ex.confidence < 0.6 ? ' · 인식 정확도 낮음, 내용 확인 필요' : ''}`);
      toast({ title: '문서 내용을 불러왔어요', body: ex.title || '내용을 확인·수정해 주세요', tone: 'ai' });
    } finally {
      setScanning(false);
    }
  };

  /** 첨부한 현장 사진 → 제목·설명·분류 자동 작성 */
  const fillFromPhoto = async () => {
    if (!photo) return;
    setAnalyzing(true);
    try {
      const a = await analyzeReportPhoto(photo, { buildingName: building?.name, location: location || undefined, userNote: description.trim() || title.trim() || undefined });
      if (!a.isFacilityIssue && a.confidence < 0.4) { toast({ title: '시설 문제가 잘 보이지 않아요', body: '문제 부위가 잘 보이게 다시 찍어 주세요', tone: 'info' }); return; }
      if (!title.trim() || a.confidence >= 0.6) setTitle(a.title);
      if (!description.trim() || a.confidence >= 0.6) setDescription(a.description);
      setDepartment(a.department); setCategory(a.category); setPriority(a.priority);
      if (a.department === 'general') setBuildingId('');
      setDismissedFor(`${a.department}|${a.category}|${a.priority}`);
      const offline = a.model.startsWith('offline');
      toast({ title: offline ? '규칙 기반으로 분류했어요' : 'AI가 사진을 보고 작성했어요', body: offline ? 'AI 미연결 — 메모 내용으로만 추정' : a.title, tone: offline ? 'info' : 'ai' });
    } finally {
      setAnalyzing(false);
    }
  };

  const doSubmit = () => {
    if (!canSubmit || !department) return;
    const report = buildReport({
      reporter: userName, title, description, category, department,
      buildingId, location, priority, imageUrl: photo, source: 'manual',
      geo: geoPick && geoPick.buildingId === buildingId ? geoPick.fix : undefined,
    });
    submitReport(report);
    toast({ title: '신고가 접수됐어요', body: report.title, tone: 'success' });
    setDupOpen(false);
    setResult({ variant: 'new', report });
  };

  const onSubmitTap = async () => {
    if (!canSubmit) return;
    setChecking(true);
    const found: DuplicateMatch[] = await findDuplicates(
      { title, description, category, buildingId, location: location || undefined }, loadReports(),
    ).catch(() => []);
    setChecking(false);
    if (found.length > 0) { setDups(found); setDupOpen(true); return; }
    doSubmit();
  };

  const doMerge = (m: DuplicateMatch) => {
    mergeDuplicate(m.report.id, userName, description || title);
    const merged = loadReports().find(r => r.id === m.report.id) ?? m.report;
    setDupOpen(false);
    toast({ title: '기존 신고에 합쳐졌어요', tone: 'ai' });
    setResult({ variant: 'merged', report: merged, mergedCount: (merged.duplicateCount ?? 1) + 1 });
  };

  const priorityColor = useMemo(() => (priority === 'high' ? '#dc2626' : priority === 'low' ? '#6b7280' : '#d97706'), [priority]);

  if (result) {
    return <SuccessScreen variant={result.variant} report={result.report} mergedCount={result.mergedCount} onMyReports={onMyReports} onHome={onHome} />;
  }

  return (
    <div className="app-container flex flex-col min-h-screen">
      <TopBar title="직접 작성" subtitle="시설 문제를 알려주세요" onBack={onCancel} />
      <div className="flex-1 px-4 py-4 space-y-5 pb-6">
        <label className={`press flex items-center gap-3 min-h-[64px] px-4 rounded-xl2 border border-ai-from/20 bg-ai-soft cursor-pointer ${scanning ? 'opacity-70 pointer-events-none' : ''}`}>
          <span className="w-10 h-10 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0">{scanning ? <Sparkles size={20} className="animate-pulse" /> : <ScanLine size={20} />}</span>
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-extrabold text-ai-ink">{scanning ? '문서를 읽는 중…' : '종이 신고서·메모 사진으로 자동 입력'}</span>
            <span className="block text-xs text-ink-3 truncate">{scanNote || '손글씨 메모, 캡처 화면도 AI가 읽어 아래 칸을 채워요'}</span>
          </span>
          <input type="file" accept="image/*" className="hidden" disabled={scanning} onChange={onDocFile} />
        </label>

        <Field label="신고 대상 부서" required>
          <DepartmentGrid value={department} onChange={d => { setDepartment(d); if (d === 'general') setBuildingId(''); }} />
        </Field>

        <Field label="제목" required>
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="예) 3층 화장실 수도꼭지 파손" maxLength={40} />
        </Field>

        <Field label="상세 설명" hint="상황을 적으면 AI가 부서·유형을 추천해요">
          <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="문제 상황을 자세히 설명해주세요" />
        </Field>

        {showSuggestion && suggestion && (
          <AiSuggestionStrip
            suggestion={suggestion}
            onApply={() => {
              setDepartment(suggestion.department);
              setCategory(suggestion.category);
              setPriority(suggestion.priority);
              if (suggestion.department === 'general') setBuildingId('');
              setDismissedFor(suggestionKey);
            }}
            onDismiss={() => setDismissedFor(suggestionKey)}
          />
        )}

        {department && department !== 'general' && (
          <Field label="문제 유형" required>
            <CategoryChips value={category} onChange={setCategory} />
          </Field>
        )}

        <Field label="긴급도">
          <Segmented options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} color={priorityColor} />
        </Field>

        {department && department !== 'general' && (
          <Field label="건물" required>
            <div className="space-y-2">
              <LocationSuggest value={buildingId} onApply={applyGeo} onPickOther={() => setPickerOpen(true)} />
              <BuildingPickerButton value={buildingId} onClick={() => setPickerOpen(true)} />
            </div>
            {department === 'env' && zone && (
              <p className="mt-1.5 text-xs font-semibold px-1" style={{ color: zone.color }}>📍 담당: {zone.adminName}</p>
            )}
          </Field>
        )}

        <Field label="상세 위치">
          <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="예) 3층 남자화장실 입구 앞" />
        </Field>

        <Field label="사진 첨부">
          {photo ? (
            <div className="relative rounded-xl2 overflow-hidden">
              <img src={photo} alt="첨부 사진" className="w-full h-44 object-cover bg-surface-3" />
              <button onClick={() => setPhoto('')} aria-label="사진 제거" className="press absolute top-2 right-2 w-9 h-9 rounded-full bg-ink/70 text-white flex items-center justify-center"><X size={18} /></button>
              <div className="absolute bottom-2 left-2 right-2">
                <Button variant="ai" size="sm" full loading={analyzing} icon={<Sparkles size={14} />} onClick={fillFromPhoto}>
                  {analyzing ? '사진 분석 중' : '사진 분석으로 제목·설명·분류 채우기'}
                </Button>
              </div>
            </div>
          ) : (
            <label className="press flex items-center gap-3 h-[64px] px-4 rounded-xl2 border border-dashed border-line-strong bg-white cursor-pointer">
              <span className="w-10 h-10 rounded-xl bg-surface-3 text-ink-3 flex items-center justify-center"><Camera size={20} /></span>
              <span className="flex-1">
                <span className="block text-[14px] font-bold text-ink">사진 추가 (선택)</span>
                <span className="block text-xs text-ink-4">카메라 또는 앨범에서 선택</span>
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={onFile} />
            </label>
          )}
        </Field>
      </div>

      <div className="sticky bottom-0 px-4 pt-3 bg-white/92 backdrop-blur-md border-t border-line safe-bottom">
        <Button size="lg" full onClick={onSubmitTap} disabled={!canSubmit} loading={checking}>
          {checking ? '비슷한 신고 확인 중' : '신고 접수하기'}
        </Button>
      </div>

      <BuildingPicker open={pickerOpen} onClose={() => setPickerOpen(false)} value={buildingId} onSelect={setBuildingId} />
      <DuplicateSheet
        open={dupOpen}
        matches={dups}
        onClose={() => setDupOpen(false)}
        onMerge={doMerge}
        onNew={doSubmit}
      />
    </div>
  );
}
