import { useMemo, useState } from 'react';
import { Database, Download, RotateCcw } from 'lucide-react';
import { Button, Card, SectionTitle, Sheet } from '../../components/ui';
import { STORAGE_KEYS, resetDemoData, type Collection } from '../../data/store';
import { toast } from '../../lib/notify';
import { useStoreTick } from './useStoreTick';

const LABELS: Record<Collection, string> = {
  reports: '신고', announcements: '공지', sports_apps: '대관 신청', penalties: '제재',
  suspensions: '이용 정지', maintenance_reports: '예방정비 리포트',
};

function readRaw(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function countOf(raw: string | null): number {
  if (!raw) return 0;
  try {
    const v: unknown = JSON.parse(raw);
    if (Array.isArray(v)) return v.length;
    if (v && typeof v === 'object') return Object.keys(v).length;
  } catch { /* ignore */ }
  return 0;
}

const kb = (bytes: number) => (bytes / 1024).toFixed(1);

export default function DataTab() {
  const tick = useStoreTick();
  const [confirm, setConfirm] = useState(false);

  const rows = useMemo(() => (Object.keys(STORAGE_KEYS) as Collection[]).map(c => {
    const raw = readRaw(STORAGE_KEYS[c]);
    return { c, key: STORAGE_KEYS[c], bytes: raw ? new Blob([raw]).size : 0, count: countOf(raw) };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [tick]);
  const total = rows.reduce((n, r) => n + r.bytes, 0);

  const exportJson = () => {
    const data: Record<string, unknown> = { exportedAt: new Date().toISOString() };
    for (const r of rows) {
      const raw = readRaw(r.key);
      try { data[r.c] = raw ? JSON.parse(raw) : null; } catch { data[r.c] = raw; }
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suwon-facility-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ title: 'JSON 내보내기 완료', body: `${rows.length}개 컬렉션 · ${kb(total)} KB`, tone: 'success' });
  };

  const doReset = () => {
    resetDemoData();
    setConfirm(false);
    toast({ title: '데모 데이터를 초기화했어요', body: '신고·대관은 시드로, 공지·제재·리포트는 비워졌습니다.', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle action={<span className="text-[12px] font-bold text-ink-3">합계 {kb(total)} KB</span>}>localStorage 사용량</SectionTitle>
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map(r => {
              const pct = total ? Math.max(2, Math.round((r.bytes / total) * 100)) : 0;
              return (
                <li key={r.c} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-surface-3 text-ink-3 flex items-center justify-center shrink-0"><Database size={14} /></span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14px] font-bold text-ink truncate">{LABELS[r.c]}</span>
                        <span className="text-[13px] font-extrabold text-ink tabular-nums">{kb(r.bytes)} <span className="text-ink-4 font-bold">KB</span></span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <code className="text-[11px] text-ink-4 truncate">{r.key}</code>
                        <span className="text-[11px] font-bold text-ink-3 whitespace-nowrap">{r.count}건</span>
                      </div>
                      <div className="mt-2 h-1 rounded-full bg-surface-3 overflow-hidden">
                        <div className="h-full rounded-full bg-ink-2" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      <section>
        <SectionTitle>작업</SectionTitle>
        <div className="grid gap-3">
          <Button variant="outline" size="lg" full icon={<Download size={18} />} onClick={exportJson}>JSON 내보내기</Button>
          <Button variant="danger" size="lg" full icon={<RotateCcw size={18} />} onClick={() => setConfirm(true)}>데모 데이터 초기화</Button>
        </div>
        <p className="mt-3 px-1 text-[12px] text-ink-4 leading-relaxed">
          초기화는 신고·대관 신청을 시드 데이터로 되돌리고 공지·제재·예방정비 리포트를 비웁니다. Supabase 연결 시 클라우드 데이터도 함께 덮어씁니다.
        </p>
      </section>

      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="데모 데이터를 초기화할까요?"
        footer={
          <div className="grid grid-cols-2 gap-2 pb-1">
            <Button variant="secondary" size="lg" onClick={() => setConfirm(false)}>취소</Button>
            <Button variant="danger" size="lg" onClick={doReset}>초기화</Button>
          </div>
        }
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">
          이 기기에 저장된 모든 컬렉션이 시드 상태로 돌아갑니다. 사용자가 추가한 신고·공지·대관 신청은 복구할 수 없습니다.
          필요하면 먼저 <b>JSON 내보내기</b>로 백업하세요.
        </p>
      </Sheet>
    </div>
  );
}
