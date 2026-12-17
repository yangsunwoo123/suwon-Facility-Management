import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, Download, Sparkles, Plus, Trash2, ChevronDown, ChevronUp, Mail } from 'lucide-react';
import { TopBar, Segmented, Button, Card, Field, Input, Textarea, Badge } from '../../components/ui';
import type { IssueReport } from '../../data/types';
import { buildGongmunHtml, buildFormHtml, printDoc, downloadDoc, type GongmunFields, type FormFields } from '../../utils/docTemplates';
import { draftGongmun, draftRepairForm } from '../../ai';
import { toast } from '../../lib/notify';
import { Section, DraftMark } from './shared';

type DocTab = 'gongmun' | 'form';

/**
 * 공문/시설보수신청서 뷰 — 관리자·중간관리자 공용.
 * AI 초안: draftGongmun() → 편집 가능한 필드 → buildGongmunHtml(fields)
 */
export default function DocView({
  report, managerTitle, managerName, color, onBack, headerBadge,
}: {
  report: IssueReport;
  managerTitle: string;
  managerName: string;
  color: string;
  onBack: () => void;
  headerBadge?: string;
}) {
  const r = report;
  const [tab, setTab] = useState<DocTab>('gongmun');
  const [fields, setFields] = useState<GongmunFields | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [editorOpen, setEditorOpen] = useState(true);
  const [draftModel, setDraftModel] = useState('');
  const [formFields, setFormFields] = useState<FormFields | null>(null);
  const [formModel, setFormModel] = useState('');
  const [formDrafting, setFormDrafting] = useState(false);

  const gongmunHtml = useMemo(() => buildGongmunHtml(r, managerTitle, managerName, fields ?? undefined), [r, managerTitle, managerName, fields]);
  const formHtml = useMemo(() => buildFormHtml(r, managerTitle, managerName, formFields ?? undefined), [r, managerTitle, managerName, formFields]);
  const currentHtml = tab === 'gongmun' ? gongmunHtml : formHtml;
  const filename = tab === 'gongmun' ? `공문_${r.id}.doc` : `시설보수신청서_${r.id}.doc`;

  const runDraft = async () => {
    setDrafting(true);
    try {
      const d = await draftGongmun(r);
      setFields({ subject: d.subject, body: d.body, actions: d.actions, deadlineDays: d.deadlineDays });
      const usedAi = !d.model.startsWith('offline');
      setDraftModel(d.model);
      setEditorOpen(true);
      toast({ title: usedAi ? 'AI 초안을 작성했어요' : '템플릿 초안을 작성했어요', body: '내용을 검토·수정한 뒤 인쇄하세요', tone: usedAi ? 'ai' : 'info' });
    } finally {
      setDrafting(false);
    }
  };

  const patch = (p: Partial<GongmunFields>) => setFields(f => f ? { ...f, ...p } : f);

  const runFormDraft = async () => {
    setFormDrafting(true);
    try {
      const d = await draftRepairForm(r);
      setFormFields({ title: d.title, description: d.description, requestedWork: d.requestedWork, note: d.note, contact: managerName });
      setFormModel(d.model);
      const offline = d.model.startsWith('offline');
      toast({ title: offline ? '템플릿으로 신청서를 채웠습니다' : 'AI가 신청서를 채웠습니다', body: '요청 작업·비고를 확인한 뒤 인쇄하세요', tone: offline ? 'info' : 'ai' });
    } finally {
      setFormDrafting(false);
    }
  };
  const patchForm = (p: Partial<FormFields>) => setFormFields(f => f ? { ...f, ...p } : f);

  return (
    <div className="pb-8">
      <TopBar
        title="공문 · 양식"
        subtitle={r.title}
        onBack={onBack}
        right={headerBadge ? <Badge color={color} bg={color + '18'}>{headerBadge}</Badge> : undefined}
        className="no-print"
      />

      <div className="mx-auto max-w-[1100px] md:grid md:grid-cols-[400px_1fr] md:gap-6 md:items-start">
        <div>
          <Section className="pt-4">
            <div className="rounded-xl2 px-4 py-3 flex items-center gap-3 border" style={{ background: color + '0d', borderColor: color + '33' }}>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: color }}><Mail size={16} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] font-bold" style={{ color }}>발신 · {managerTitle}</div>
                <div className="text-[13.5px] font-extrabold text-ink truncate">{r.buildingName}{r.location ? ` ${r.location}` : ''}</div>
                {r.midApprovedAt && <div className="text-[11px] text-ink-3 mt-0.5">1차 승인 {new Date(r.midApprovedAt).toLocaleString('ko-KR')}</div>}
              </div>
            </div>
          </Section>

          <Section className="pt-3">
            <Segmented
              value={tab}
              onChange={setTab}
              color={color}
              options={[{ id: 'gongmun', label: '공문' }, { id: 'form', label: '시설보수신청서' }]}
            />
          </Section>

          {tab === 'gongmun' && (
            <Section className="pt-3">
              <Card className="animate-fade-up">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl ai-gradient text-white flex items-center justify-center"><Sparkles size={16} /></span>
                    <div>
                      <div className="text-[14px] font-extrabold text-ink">AI 초안 작성</div>
                      <div className="text-[11.5px] text-ink-3">신고 내용으로 제목·본문·조치사항·기한을 채웁니다</div>
                    </div>
                  </div>
                  {fields && (
                    <button onClick={() => setEditorOpen(v => !v)} aria-label={editorOpen ? '접기' : '펼치기'} className="press w-9 h-9 rounded-full flex items-center justify-center text-ink-3 hover:bg-surface-3">
                      {editorOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                  )}
                </div>

                {!fields ? (
                  <Button variant="ai" full size="lg" className="mt-3" loading={drafting} icon={<Sparkles size={16} />} onClick={runDraft}>
                    {drafting ? 'AI가 공문을 작성하는 중…' : '✨ AI 초안 작성'}
                  </Button>
                ) : (
                  <>
                    <div className="mt-3">
                      <DraftMark model={draftModel} loading={drafting} onRedo={runDraft} hint="검토 후 사용 — 내용을 확인·수정하세요" />
                    </div>
                    {editorOpen && (
                      <div className="mt-3 space-y-3 animate-fade-in">
                        <Field label="제목">
                          <Input value={fields.subject} onChange={e => patch({ subject: e.target.value })} />
                        </Field>
                        <Field label="본문" hint="줄바꿈으로 항목을 나눕니다. 번호는 자동으로 매겨집니다.">
                          <Textarea value={fields.body} onChange={e => patch({ body: e.target.value })} className="min-h-[120px]" />
                        </Field>
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[12.5px] font-bold text-ink-2">요청 조치사항</span>
                            <button onClick={() => patch({ actions: [...fields.actions, ''] })} className="press inline-flex items-center gap-1 text-[12px] font-bold" style={{ color }}><Plus size={13} /> 추가</button>
                          </div>
                          <div className="space-y-2">
                            {fields.actions.map((a, i) => (
                              <div key={i} className="flex gap-2">
                                <span className="w-7 h-12 flex items-center justify-center text-[12px] font-extrabold text-ink-4 shrink-0">{['가', '나', '다', '라', '마', '바'][i] ?? i + 1}</span>
                                <Input value={a} onChange={e => patch({ actions: fields.actions.map((x, j) => j === i ? e.target.value : x) })} />
                                <button onClick={() => patch({ actions: fields.actions.filter((_, j) => j !== i) })} aria-label="삭제" className="press w-11 h-12 rounded-xl flex items-center justify-center text-ink-4 hover:text-danger hover:bg-red-50 shrink-0"><Trash2 size={16} /></button>
                              </div>
                            ))}
                          </div>
                        </div>
                        <Field label="조치 기한 (일)">
                          <div className="flex items-center gap-2">
                            {[2, 7, 14].map(d => (
                              <button key={d} onClick={() => patch({ deadlineDays: d })} className={`press h-10 px-3.5 rounded-xl text-[13px] font-bold border ${fields.deadlineDays === d ? 'text-white border-transparent' : 'bg-white text-ink-2 border-line'}`} style={fields.deadlineDays === d ? { background: color } : undefined}>{d}일</button>
                            ))}
                            <Input type="number" min={1} max={90} value={fields.deadlineDays} onChange={e => patch({ deadlineDays: Math.max(1, Number(e.target.value) || 1) })} className="w-24 h-10 text-center" />
                          </div>
                        </Field>
                        <button onClick={() => { setFields(null); setDraftModel(''); }} className="press min-h-[44px] text-[12px] font-bold text-ink-4 hover:text-danger">기본 템플릿으로 되돌리기</button>
                      </div>
                    )}
                  </>
                )}
              </Card>
            </Section>
          )}

          {tab === 'form' && (
            <Section className="pt-3">
              <Card className="animate-fade-up">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0"><Sparkles size={16} /></span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-extrabold text-ink">AI로 신청서 채우기</div>
                    <div className="text-[11.5px] text-ink-3">신고 내용·사진 분석을 바탕으로 작업명·상세·요청 작업·비고를 작성합니다</div>
                  </div>
                </div>
                {!formFields ? (
                  <Button variant="ai" full size="lg" className="mt-3" loading={formDrafting} icon={<Sparkles size={16} />} onClick={runFormDraft}>
                    {formDrafting ? '신청서를 작성하는 중…' : '✨ AI로 채우기'}
                  </Button>
                ) : (
                  <div className="mt-3 space-y-3 animate-fade-in">
                    <DraftMark model={formModel} loading={formDrafting} onRedo={runFormDraft} />
                    <Field label="작업명"><Input value={formFields.title} onChange={e => patchForm({ title: e.target.value })} /></Field>
                    <Field label="상세 내용"><Textarea value={formFields.description} onChange={e => patchForm({ description: e.target.value })} className="min-h-[100px]" /></Field>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[12.5px] font-bold text-ink-2">요청 작업</span>
                        <button onClick={() => patchForm({ requestedWork: [...formFields.requestedWork, ''] })} className="press inline-flex items-center gap-1 text-[12px] font-bold" style={{ color }}><Plus size={13} /> 추가</button>
                      </div>
                      <div className="space-y-2">
                        {formFields.requestedWork.map((w, i) => (
                          <div key={i} className="flex gap-2">
                            <span className="w-7 h-12 flex items-center justify-center text-[12px] font-extrabold text-ink-4 shrink-0">{i + 1}</span>
                            <Input value={w} onChange={e => patchForm({ requestedWork: formFields.requestedWork.map((x, j) => j === i ? e.target.value : x) })} />
                            <button onClick={() => patchForm({ requestedWork: formFields.requestedWork.filter((_, j) => j !== i) })} aria-label="삭제" className="press w-11 h-12 rounded-xl flex items-center justify-center text-ink-4 hover:text-danger hover:bg-red-50 shrink-0"><Trash2 size={16} /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                    <Field label="비고"><Textarea value={formFields.note} onChange={e => patchForm({ note: e.target.value })} className="min-h-[70px]" /></Field>
                    <Field label="담당자 연락처"><Input value={formFields.contact ?? ''} onChange={e => patchForm({ contact: e.target.value })} placeholder="이름 · 내선" /></Field>
                    <button onClick={() => { setFormFields(null); setFormModel(''); }} className="press min-h-[44px] text-[12px] font-bold text-ink-4 hover:text-danger">기본 양식으로 되돌리기</button>
                  </div>
                )}
              </Card>
            </Section>
          )}

          <Section className="pt-3 no-print">
            <div className="flex gap-2">
              <Button full size="lg" color={color} icon={<Printer size={17} />} onClick={() => printDoc(currentHtml)}>인쇄 / PDF</Button>
              <Button full size="lg" variant="secondary" icon={<Download size={17} />} onClick={() => { downloadDoc(currentHtml, filename); toast({ title: 'Word 파일을 내려받았습니다', body: filename, tone: 'success' }); }}>Word (.doc)</Button>
            </div>
          </Section>
        </div>

        <Section className="pt-3 md:pt-4">
          <Card padded={false} className="overflow-hidden">
            <div className="px-4 h-10 flex items-center justify-between hairline">
              <span className="text-[12px] font-bold text-ink-3">미리보기 · {tab === 'gongmun' ? '시설보수 공문' : '시설보수신청서'}</span>
              <span className="text-[11px] text-ink-4">A4</span>
            </div>
            <A4Preview key={tab} html={currentHtml} />
          </Card>
        </Section>
      </div>
    </div>
  );
}

/** A4(210×297mm) 문서를 컨테이너 폭에 맞춰 축소해 보여주는 미리보기 — 폰에서도 한 장이 잘리지 않고 통째로 보인다 */
const A4_W = 794; // 210mm @ 96dpi
const A4_H = 1123; // 297mm @ 96dpi
function A4Preview({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / A4_W));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="w-full overflow-hidden bg-surface-2" style={{ height: Math.round(A4_H * scale) + 16, padding: 8 }}>
      <iframe
        srcDoc={html}
        sandbox=""
        title="문서 미리보기"
        className="bg-white shadow-card"
        style={{ width: A4_W, height: A4_H, border: 'none', transform: `scale(${scale})`, transformOrigin: 'top left', display: 'block' }}
      />
    </div>
  );
}
