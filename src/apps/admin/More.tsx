import { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, QrCode, Bell, BellOff, Cloud, CloudOff, LogOut, ChevronRight, ShieldCheck, Sparkles } from 'lucide-react';
import { Card, SectionTitle, Button, Sheet, Field, Input, Textarea, EmptyState, Badge, ListRow } from '../../components/ui';
import type { Announcement } from '../../data/types';
import { isCloudEnabled, getSyncState, onSyncStateChange } from '../../data/store';
import { notifyPermission, requestNotifyPermission, toast } from '../../lib/notify';
import { aiAvailable, aiModelName, draftAnnouncement } from '../../ai';
import { Section, DraftMark } from './shared';
import { fmtDateTime } from './utils';
import { ADMIN_COLOR, scopeLabel, type AdminSession } from './accounts';

export default function More({
  session, announcements, onPost, onDelete, onOpenQr, onLogout,
}: {
  session: AdminSession;
  announcements: Announcement[];
  onPost: (title: string, content: string) => void;
  onDelete: (id: string) => void;
  onOpenQr: () => void;
  onLogout: () => void;
}) {
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [points, setPoints] = useState('');
  const [annModel, setAnnModel] = useState('');
  const [annBusy, setAnnBusy] = useState(false);
  const [del, setDel] = useState<Announcement | null>(null);

  const runAnnDraft = async () => {
    const src = points.trim() || content.trim() || title.trim();
    if (!src) return;
    setAnnBusy(true);
    try {
      const d = await draftAnnouncement(src);
      setTitle(d.title.slice(0, 60)); setContent(d.content); setAnnModel(d.model);
      const offline = d.model.startsWith('offline');
      toast({ title: offline ? '템플릿으로 공지를 만들었습니다' : 'AI가 공지문을 작성했습니다', body: '내용을 확인·수정한 뒤 게시하세요', tone: offline ? 'info' : 'ai' });
    } finally {
      setAnnBusy(false);
    }
  };
  const [logoutAsk, setLogoutAsk] = useState(false);
  const [perm, setPerm] = useState(notifyPermission());
  const [sync, setSync] = useState(getSyncState());
  useEffect(() => onSyncStateChange(setSync), []);

  const submit = () => {
    if (!title.trim() || !content.trim()) return;
    onPost(title.trim(), content.trim());
    setTitle(''); setContent(''); setPoints(''); setAnnModel(''); setForm(false);
    toast({ title: '공지를 게시했어요', body: title.trim(), tone: 'success' });
  };

  const askPerm = async () => {
    const ok = await requestNotifyPermission();
    setPerm(notifyPermission());
    toast(ok ? { title: '알림이 켜졌습니다', body: '새 신고가 접수되면 알려드립니다', tone: 'success' } : { title: '알림 권한이 거부되었습니다', body: '브라우저 설정에서 허용해 주세요', tone: 'warning' });
  };

  const cloud = isCloudEnabled();
  const syncLabel = ({ local: "로컬", connecting: "연결 중", live: "실시간", error: "오류" } as const)[sync];

  return (
    <div className="mx-auto max-w-[1100px] pb-10">
      <div className="md:grid md:grid-cols-2 md:gap-6 md:items-start">
        <div>
          <Section className="pt-4">
            <Card className="animate-fade-up">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-[18px] font-extrabold" style={{ background: ADMIN_COLOR }}>{session.name.slice(0, 1)}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[16px] font-extrabold text-ink truncate">{session.name}</div>
                  <div className="text-[12.5px] text-ink-3 flex items-center gap-1.5 mt-0.5">
                    <ShieldCheck size={13} style={{ color: ADMIN_COLOR }} /> {session.isSuper ? '통합 관리자' : '담당 관리자'} · {scopeLabel(session)}
                  </div>
                </div>
              </div>
            </Card>
          </Section>

          <Section className="pt-6">
            <SectionTitle>도구</SectionTitle>
            <Card padded={false} className="overflow-hidden divide-y divide-line animate-fade-up" style={{ animationDelay: '60ms' }}>
              <ListRow
                onClick={onOpenQr}
                leading={<span className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ background: ADMIN_COLOR }}><QrCode size={18} /></span>}
                title={<span className="text-[14.5px] font-bold text-ink">QR 스티커 생성</span>}
                desc={<span className="text-[12px] text-ink-3">건물·층별 신고 QR을 만들어 인쇄</span>}
                trailing={<ChevronRight size={18} className="text-ink-4" />}
              />
              <ListRow
                onClick={perm === 'granted' || perm === 'unsupported' ? undefined : askPerm}
                leading={<span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: perm === 'granted' ? '#dcfce7' : '#f1f5f9', color: perm === 'granted' ? '#15803d' : '#64748b' }}>{perm === 'granted' ? <Bell size={18} /> : <BellOff size={18} />}</span>}
                title={<span className="text-[14.5px] font-bold text-ink">새 신고 알림</span>}
                desc={<span className="text-[12px] text-ink-3">{perm === 'granted' ? '켜짐 — 앱이 백그라운드일 때 OS 알림' : perm === 'denied' ? '브라우저에서 차단됨' : perm === 'unsupported' ? '이 브라우저는 알림을 지원하지 않습니다' : '탭하여 알림 허용'}</span>}
                trailing={perm === 'granted' ? <Badge size="xs" color="#15803d" bg="#dcfce7">ON</Badge> : perm === 'default' ? <ChevronRight size={18} className="text-ink-4" /> : <Badge size="xs" color="#64748b" bg="#f1f5f9">OFF</Badge>}
              />
              <ListRow
                leading={<span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: cloud ? '#eff6ff' : '#f1f5f9', color: cloud ? '#1a56db' : '#64748b' }}>{cloud ? <Cloud size={18} /> : <CloudOff size={18} />}</span>}
                title={<span className="text-[14.5px] font-bold text-ink">클라우드 동기화</span>}
                desc={<span className="text-[12px] text-ink-3">{cloud ? `연결됨 · 상태 ${syncLabel}` : '로컬 저장 모드 — 같은 기기 안에서만 공유'}</span>}
                trailing={<Badge size="xs" color={cloud ? '#1a56db' : '#64748b'} bg={cloud ? '#eff6ff' : '#f1f5f9'}>{cloud ? 'ON' : 'LOCAL'}</Badge>}
              />
              <ListRow
                leading={<span className="w-10 h-10 rounded-xl flex items-center justify-center text-white ai-gradient"><Sparkles size={18} /></span>}
                title={<span className="text-[14.5px] font-bold text-ink">AI 엔진</span>}
                desc={<span className="text-[12px] text-ink-3">{aiAvailable() ? `${aiModelName()} · 사진 분석 · 문서 OCR · 공문/공지/답변 초안 · 주간 리포트` : '미연결 — 규칙·통계 기반 템플릿으로 동작'}</span>}
                trailing={<Badge size="xs" color={aiAvailable() ? '#6d28d9' : '#64748b'} bg={aiAvailable() ? '#f3f0ff' : '#f1f5f9'}>{aiAvailable() ? 'Gemini' : '템플릿'}</Badge>}
              />
            </Card>
          </Section>

          <Section className="pt-6">
            <Button full size="lg" variant="outline" icon={<LogOut size={17} />} onClick={() => setLogoutAsk(true)} className="!text-danger">로그아웃</Button>
          </Section>
        </div>

        <Section className="pt-6 md:pt-4">
          <SectionTitle action={<Button size="sm" color={ADMIN_COLOR} icon={<Plus size={14} />} onClick={() => setForm(true)}>새 공지</Button>}>
            <span className="inline-flex items-center gap-1.5"><Megaphone size={16} /> 공지사항 <span className="text-ink-4 text-[13px]">{announcements.length}</span></span>
          </SectionTitle>
          {announcements.length === 0 ? (
            <Card><EmptyState icon={<Megaphone size={26} />} title="등록된 공지가 없습니다" desc="학생·교직원 앱 홈에 노출되는 공지를 작성하세요." action={<Button color={ADMIN_COLOR} icon={<Plus size={15} />} onClick={() => setForm(true)}>공지 작성</Button>} /></Card>
          ) : (
            <div className="space-y-2.5">
              {announcements.map((a, i) => (
                <Card key={a.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14.5px] font-extrabold text-ink">{a.title}</span>
                        {a.authorRole === 'dev' && <Badge size="xs" color="#0f172a" bg="#f1f5f9">시스템</Badge>}
                      </div>
                      <p className="text-[13.5px] text-ink-2 leading-relaxed mt-1.5 whitespace-pre-wrap">{a.content}</p>
                      <div className="text-[11.5px] text-ink-4 mt-2">{a.author} · {fmtDateTime(a.postedAt)}</div>
                    </div>
                    <button onClick={() => setDel(a)} aria-label="공지 삭제" className="press w-11 h-11 -mr-2 -mt-1 rounded-full flex items-center justify-center text-ink-4 hover:text-danger hover:bg-red-50 shrink-0"><Trash2 size={17} /></button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Section>
      </div>

      <Sheet
        open={form}
        onClose={() => setForm(false)}
        title="새 공지 작성"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setForm(false)}>취소</Button><Button full color={ADMIN_COLOR} disabled={!title.trim() || !content.trim()} onClick={submit}>게시</Button></div>}
      >
        <div className="space-y-3">
          <div className="rounded-xl2 p-3 border border-ai-from/20 bg-ai-soft">
            <div className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ai-ink"><Sparkles size={14} /> AI 공지 작성</div>
            <Textarea value={points} onChange={e => setPoints(e.target.value)} placeholder="요점만 적으세요. 예) 공학관 3층 단수 / 5월 12일 10~12시 / 배관 교체 / 화장실 이용 불가" className="mt-2 min-h-[64px] bg-white" />
            <Button variant="ai" size="sm" className="mt-2" loading={annBusy} disabled={!points.trim() && !content.trim() && !title.trim()} icon={<Sparkles size={14} />} onClick={runAnnDraft}>
              {annBusy ? '작성 중' : annModel ? '다시 작성' : '제목·내용 자동 작성'}
            </Button>
            {annModel && <div className="mt-2"><DraftMark model={annModel} /></div>}
          </div>
          <Field label="제목" required><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="예) 공학관 3층 단수 안내 (5/12 10~12시)" maxLength={60} /></Field>
          <Field label="내용" required hint="학생·교직원 앱 홈 상단에 바로 노출됩니다"><Textarea value={content} onChange={e => setContent(e.target.value)} placeholder="공지 내용을 입력하세요" className="min-h-[140px]" /></Field>
        </div>
      </Sheet>

      <Sheet
        open={!!del}
        onClose={() => setDel(null)}
        title="공지를 삭제할까요?"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setDel(null)}>취소</Button><Button full variant="danger" onClick={() => { if (del) { onDelete(del.id); toast({ title: '공지를 삭제했습니다', tone: 'info' }); } setDel(null); }}>삭제</Button></div>}
      >
        <p className="text-[14px] text-ink-2 leading-relaxed"><b>{del?.title}</b> 공지가 모든 사용자 앱에서 사라집니다. 되돌릴 수 없습니다.</p>
      </Sheet>

      <Sheet
        open={logoutAsk}
        onClose={() => setLogoutAsk(false)}
        title="로그아웃"
        footer={<div className="flex gap-2"><Button variant="secondary" full onClick={() => setLogoutAsk(false)}>취소</Button><Button full variant="danger" onClick={onLogout}>로그아웃</Button></div>}
      >
        <p className="text-[14px] text-ink-2 leading-relaxed">자동 로그인이 해제됩니다. 다음 접속 시 다시 로그인해야 합니다.</p>
      </Sheet>
    </div>
  );
}
