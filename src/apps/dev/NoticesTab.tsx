import { useMemo, useState } from 'react';
import { Megaphone, Plus, Trash2, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, SectionTitle, Sheet, Textarea } from '../../components/ui';
import { addAnnouncement, deleteAnnouncement, loadAnnouncements, type Collection } from '../../data/store';
import type { Announcement } from '../../data/types';
import { toast } from '../../lib/notify';
import { draftAnnouncement } from '../../ai';
import { DraftMark } from '../admin/shared';
import { DEV, useStoreTick } from './useStoreTick';

const KEYS: Collection[] = ['announcements'];

const fmt = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function NoticesTab() {
  const tick = useStoreTick(KEYS);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [err, setErr] = useState('');
  const [points, setPoints] = useState('');
  const [annModel, setAnnModel] = useState('');
  const [annBusy, setAnnBusy] = useState(false);
  const [target, setTarget] = useState<Announcement | null>(null);

  const runAnnDraft = async () => {
    const src = points.trim() || content.trim() || title.trim();
    if (!src) { setErr('요점이나 내용을 먼저 적어 주세요.'); return; }
    setAnnBusy(true);
    try {
      const d = await draftAnnouncement(src);
      setTitle(d.title.slice(0, 60)); setContent(d.content); setAnnModel(d.model); setErr('');
      toast({ title: d.model.startsWith('offline') ? '템플릿으로 공지를 만들었어요' : 'AI가 공지문을 작성했어요', body: '확인·수정 후 등록하세요', tone: d.model.startsWith('offline') ? 'info' : 'ai' });
    } finally {
      setAnnBusy(false);
    }
  };

  const list = useMemo(
    () => [...loadAnnouncements()].sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick],
  );

  const submit = () => {
    if (!title.trim() || !content.trim()) { setErr('제목과 내용을 모두 입력하세요.'); return; }
    addAnnouncement({
      id: `ann-${Date.now()}`,
      title: title.trim(),
      content: content.trim(),
      author: '시스템 콘솔',
      authorRole: 'dev',
      postedAt: new Date().toISOString(),
    });
    setTitle(''); setContent(''); setPoints(''); setAnnModel(''); setErr('');
    toast({ title: '공지를 등록했어요', body: '모든 앱 홈 화면에 즉시 표시됩니다.', tone: 'success' });
  };

  const remove = () => {
    if (!target) return;
    deleteAnnouncement(target.id);
    setTarget(null);
    toast({ title: '공지를 삭제했어요', tone: 'info' });
  };

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>새 공지</SectionTitle>
        <Card className="space-y-3.5">
          <div className="rounded-xl2 p-3 border border-ai-from/20 bg-ai-soft">
            <div className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ai-ink"><Sparkles size={14} /> AI 공지 작성</div>
            <Textarea value={points} onChange={e => setPoints(e.target.value)} placeholder="요점만 적으세요. 예) 11/12 전기 점검 / 09~11시 / 전체 건물 순차 정전" className="mt-2 min-h-[64px] bg-white" />
            <Button variant="ai" size="sm" className="mt-2" loading={annBusy} icon={<Sparkles size={14} />} onClick={runAnnDraft}>
              {annBusy ? '작성 중' : annModel ? '다시 작성' : '제목·내용 자동 작성'}
            </Button>
            {annModel && <div className="mt-2"><DraftMark model={annModel} /></div>}
          </div>
          <Field label="제목" required>
            <Input value={title} onChange={e => { setTitle(e.target.value); setErr(''); }} placeholder="예: 11/12 전기 점검 안내" maxLength={60} />
          </Field>
          <Field label="내용" required error={err || undefined} hint={err ? undefined : '모든 역할의 앱 홈 상단에 노출됩니다.'}>
            <Textarea value={content} onChange={e => { setContent(e.target.value); setErr(''); }} placeholder="공지 내용을 입력하세요" />
          </Field>
          <Button full size="lg" color={DEV} icon={<Plus size={18} />} onClick={submit}>공지 등록</Button>
        </Card>
      </section>

      <section>
        <SectionTitle action={<span className="text-[12px] font-bold text-ink-3">{list.length}건</span>}>등록된 공지</SectionTitle>
        {list.length === 0 ? (
          <Card padded={false}><EmptyState icon={<Megaphone size={26} />} title="등록된 공지가 없어요" desc="위 폼에서 첫 공지를 등록해 보세요." /></Card>
        ) : (
          <ul className="space-y-2.5">
            {list.map(a => (
              <li key={a.id}>
                <Card className="flex items-start gap-3 animate-fade-up">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge size="xs" color={a.authorRole === 'dev' ? '#fff' : '#0f9d58'} bg={a.authorRole === 'dev' ? DEV : '#dcfce7'}>
                        {a.authorRole === 'dev' ? '시스템' : '관리자'}
                      </Badge>
                      <span className="text-[11.5px] font-bold text-ink-4">{a.author} · {fmt(a.postedAt)}</span>
                    </div>
                    <h4 className="mt-1.5 text-[14.5px] font-extrabold text-ink">{a.title}</h4>
                    <p className="mt-1 text-[13px] text-ink-3 leading-relaxed whitespace-pre-wrap">{a.content}</p>
                  </div>
                  <IconButton label={`${a.title} 삭제`} onClick={() => setTarget(a)} className="-mr-2 -mt-1 hover:!text-danger">
                    <Trash2 size={18} />
                  </IconButton>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet
        open={target !== null}
        onClose={() => setTarget(null)}
        title="공지를 삭제할까요?"
        footer={
          <div className="grid grid-cols-2 gap-2 pb-1">
            <Button variant="secondary" size="lg" onClick={() => setTarget(null)}>취소</Button>
            <Button variant="danger" size="lg" onClick={remove}>삭제</Button>
          </div>
        }
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">
          <b>{target?.title}</b> 공지가 모든 앱에서 사라집니다. 이 작업은 되돌릴 수 없습니다.
        </p>
      </Sheet>
    </div>
  );
}
