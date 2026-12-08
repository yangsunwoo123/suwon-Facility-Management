import { useMemo, useRef, useState } from 'react';
import { Building2, ChevronDown, Printer, QrCode, Layers, Check, ScanLine } from 'lucide-react';
import { TopBar, Card, Button, Field, Input, Sheet, Segmented, Badge, EmptyState } from '../../components/ui';
import { BUILDINGS, ZONES } from '../../data/campus';
import type { Building, ZoneId } from '../../data/types';
import { buildQrUrl, makeQrDataUrl } from '../../utils/qr';
import { toast } from '../../lib/notify';
import { Section } from './shared';
import { ADMIN_COLOR } from './accounts';

interface StickerSpec { key: string; building: Building; floor?: string; location?: string; url: string }

const PRINT_CSS = `
@media print {
  @page { size: A4 portrait; margin: 10mm; }
  body { background: #fff !important; }
  .no-print { display: none !important; }
  .sticker-sheet { display: grid !important; grid-template-columns: repeat(2, 1fr); gap: 6mm; padding: 0 !important; }
  .sticker { break-inside: avoid; page-break-inside: avoid; box-shadow: none !important; border: 1px dashed #cbd5e1 !important; height: 86mm; }
  .app-container, .app-container.wide { max-width: none !important; box-shadow: none !important; }
}`;

function Sticker({ spec, qr }: { spec: StickerSpec; qr?: string }) {
  const { building, floor, location, url } = spec;
  return (
    <div className="sticker bg-white rounded-xl2 border border-line shadow-card p-5 flex flex-col items-center text-center">
      <div className="flex items-center gap-2 self-start">
        <img src="/logo-light.jpg" alt="수원대학교" className="h-6 w-auto object-contain" />
        <span className="text-[11px] font-extrabold text-ink-3 tracking-tight">수원대학교 시설관리</span>
      </div>
      <h3 className="mt-3 text-[17px] font-extrabold text-ink leading-tight">시설 문제를 발견했나요?</h3>
      <p className="text-[12px] text-ink-3 mt-0.5">QR을 찍으면 로그인 후 바로 신고 화면으로 이동</p>
      <div className="mt-3 w-[160px] h-[160px] rounded-xl bg-surface-2 flex items-center justify-center overflow-hidden">
        {qr ? <img src={qr} alt={`${building.name} QR`} className="w-full h-full" /> : <div className="skeleton w-full h-full" />}
      </div>
      <div className="mt-3 w-full rounded-xl px-3 py-2" style={{ background: ADMIN_COLOR + '12' }}>
        <div className="text-[15px] font-extrabold" style={{ color: ADMIN_COLOR }}>{building.name}</div>
        <div className="text-[12.5px] font-bold text-ink-2 mt-0.5">
          {floor ? `${floor}` : ''}{floor && location ? ' · ' : ''}{location ?? ''}{!floor && !location ? `${building.zone}구역` : ''}
        </div>
      </div>
      <div className="mt-2 text-[9.5px] text-ink-4 break-all leading-tight font-mono">{url.replace(/^https?:\/\//, '')}</div>
    </div>
  );
}

export default function QrStickers({ onBack, defaultZone }: { onBack: () => void; defaultZone?: ZoneId | null }) {
  const sorted = useMemo(() => {
    const zoneOrder = defaultZone ? [defaultZone, ...ZONES.map(z => z.id).filter(z => z !== defaultZone)] : ZONES.map(z => z.id);
    return [...BUILDINGS].sort((a, b) => zoneOrder.indexOf(a.zone) - zoneOrder.indexOf(b.zone) || a.name.localeCompare(b.name, 'ko'));
  }, [defaultZone]);

  const [building, setBuilding] = useState<Building>(sorted[0]);
  const [picker, setPicker] = useState(false);
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [floor, setFloor] = useState('');
  const [location, setLocation] = useState('');
  const [floorsAbove, setFloorsAbove] = useState(5);
  const [basement, setBasement] = useState(1);
  const [specs, setSpecs] = useState<StickerSpec[]>([]);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const runRef = useRef(0);

  /** 스펙을 확정하고 QR 이미지를 순차 생성 — 이벤트 핸들러에서만 호출 */
  const render = async (next: StickerSpec[]) => {
    const run = ++runRef.current;
    setSpecs(next);
    setBusy(true);
    try {
      for (const s of next) {
        if (qrs[s.key]) continue;
        const dataUrl = await makeQrDataUrl(s.url, 320);
        if (runRef.current !== run) return;
        setQrs(prev => ({ ...prev, [s.key]: dataUrl }));
      }
    } catch {
      toast({ title: 'QR 생성에 실패했습니다', body: '잠시 후 다시 시도하세요', tone: 'danger' });
    } finally {
      if (runRef.current === run) setBusy(false);
    }
  };

  const generate = () => {
    if (mode === 'single') {
      const f = floor.trim(); const loc = location.trim();
      const url = buildQrUrl({ buildingId: building.id, floor: f || undefined, location: loc || undefined });
      void render([{ key: url, building, floor: f || undefined, location: loc || undefined, url }]);
      toast({ title: 'QR 스티커를 만들었습니다', body: `${building.name}${f ? ` ${f}` : ''}`, tone: 'success' });
    } else {
      const floors: string[] = [];
      for (let i = basement; i >= 1; i--) floors.push(`B${i}`);
      for (let i = 1; i <= floorsAbove; i++) floors.push(`${i}F`);
      void render(floors.map(fl => {
        const url = buildQrUrl({ buildingId: building.id, floor: fl });
        return { key: url, building, floor: fl, url };
      }));
      toast({ title: `${floors.length}장 일괄 생성`, body: `${building.name} ${floors[0]} ~ ${floors[floors.length - 1]}`, tone: 'success' });
    }
  };

  const ready = specs.length > 0 && specs.every(s => qrs[s.key]);

  return (
    <div className="pb-10">
      <style>{PRINT_CSS}</style>
      <TopBar
        title="QR 스티커 생성"
        subtitle="건물·층별 신고 QR"
        onBack={onBack}
        className="no-print"
        right={specs.length > 0 ? <Button size="sm" variant="secondary" icon={<Printer size={14} />} onClick={() => window.print()} disabled={!ready}>인쇄</Button> : undefined}
      />

      <div className="mx-auto max-w-[1100px] md:grid md:grid-cols-[380px_1fr] md:gap-6 md:items-start">
        <div className="no-print">
          <Section className="pt-4">
            <Card className="animate-fade-up space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ background: ADMIN_COLOR }}><QrCode size={18} /></span>
                <div>
                  <div className="text-[15px] font-extrabold text-ink">스티커 설정</div>
                  <div className="text-[12px] text-ink-3">출입구·복도·화장실 앞에 부착하세요</div>
                </div>
              </div>

              <Segmented
                value={mode}
                onChange={setMode}
                color={ADMIN_COLOR}
                options={[{ id: 'single', label: '단일 위치' }, { id: 'batch', label: '층별 일괄 생성' }]}
              />

              <Field label="건물" required>
                <button onClick={() => setPicker(true)} className="press w-full h-12 px-4 rounded-xl border border-line bg-surface-2 flex items-center gap-2 text-left">
                  <Building2 size={16} className="text-ink-4" />
                  <span className="flex-1 text-[14px] font-bold text-ink truncate">{building.name}</span>
                  <Badge size="xs" color="#fff" bg={ZONES.find(z => z.id === building.zone)?.color}>{building.zone}구역</Badge>
                  <ChevronDown size={16} className="text-ink-4" />
                </button>
              </Field>

              {mode === 'single' ? (
                <>
                  <div className="grid grid-cols-[110px_1fr] gap-2">
                    <Field label="층" hint="예) 3F, B1">
                      <Input value={floor} onChange={e => setFloor(e.target.value)} placeholder="3F" />
                    </Field>
                    <Field label="세부 위치" hint="선택">
                      <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="남측 화장실 앞" />
                    </Field>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="지상 층수">
                    <Input type="number" min={1} max={30} value={floorsAbove} onChange={e => setFloorsAbove(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
                  </Field>
                  <Field label="지하 층수">
                    <Input type="number" min={0} max={5} value={basement} onChange={e => setBasement(Math.max(0, Math.min(5, Number(e.target.value) || 0)))} />
                  </Field>
                </div>
              )}

              <Button full size="lg" color={ADMIN_COLOR} icon={mode === 'single' ? <QrCode size={17} /> : <Layers size={17} />} onClick={generate} loading={busy}>
                {mode === 'single' ? 'QR 스티커 생성' : `일괄 생성 (${basement + floorsAbove}장)`}
              </Button>
              <p className="text-[11.5px] text-ink-4 leading-relaxed">
                QR에는 건물·층·위치가 담겨 사용자 앱이 신고 양식을 자동으로 채웁니다. 인쇄는 A4 한 장에 2×3 배치됩니다.
              </p>
            </Card>
          </Section>
        </div>

        <Section className="pt-4">
          {specs.length === 0 ? (
            <Card className="no-print"><EmptyState icon={<ScanLine size={28} />} title="미리보기가 여기에 표시됩니다" desc="건물과 층을 선택하고 생성 버튼을 누르세요." /></Card>
          ) : (
            <>
              <div className="no-print flex items-center justify-between mb-3">
                <span className="text-[13px] font-bold text-ink-2">{specs.length}장 · {ready ? '인쇄 준비 완료' : 'QR 생성 중…'}</span>
                <Button size="sm" variant="secondary" icon={<Printer size={14} />} onClick={() => window.print()} disabled={!ready}>인쇄 / PDF</Button>
              </div>
              <div className="sticker-sheet grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {specs.map((s, i) => (
                  <div key={s.key} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                    <Sticker spec={s} qr={qrs[s.key]} />
                  </div>
                ))}
              </div>
            </>
          )}
        </Section>
      </div>

      <Sheet open={picker} onClose={() => setPicker(false)} title="건물 선택">
        <div className="-mx-1 max-h-[60dvh] overflow-y-auto">
          {ZONES.map(z => {
            const list = sorted.filter(b => b.zone === z.id);
            return (
              <div key={z.id} className="mb-3">
                <div className="px-1 py-1.5 text-[11.5px] font-extrabold flex items-center gap-1.5" style={{ color: z.color }}>
                  <span className="w-2 h-2 rounded-full" style={{ background: z.color }} />{z.id}구역{defaultZone === z.id ? ' · 내 구역' : ''}
                </div>
                {list.map(b => {
                  const on = b.id === building.id;
                  return (
                    <button key={b.id} onClick={() => { setBuilding(b); setPicker(false); }} className="press w-full h-12 px-3 rounded-xl flex items-center gap-2 text-left hover:bg-surface-2" style={on ? { background: ADMIN_COLOR + '12' } : undefined}>
                      <span className="flex-1 text-[14px] font-bold text-ink">{b.name}</span>
                      {on && <Check size={16} style={{ color: ADMIN_COLOR }} />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
