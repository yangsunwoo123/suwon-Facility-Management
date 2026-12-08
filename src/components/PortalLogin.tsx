import { useState, useEffect, useRef, type ReactNode } from 'react';
import { CircleAlert, Check, ChevronDown, Eye, EyeOff, KeyRound, LogIn, User } from 'lucide-react';
import { Button, Field, Input } from './ui';

export interface DemoAccount { id: string; pw: string; label?: string }

interface Props {
  appType: 'user' | 'admin' | 'dev' | 'mid';
  onLogin: (id: string, password: string) => boolean;
  onLogoTap?: () => void;
  forgotPasswordUrl?: string;
  /** 발표용: 로그인 카드 아래 "데모 계정" 목록을 접이식으로 보여주고, 탭하면 자동 입력 */
  demoAccounts?: DemoAccount[];
}

/** 역할별 색. blobA/blobB 는 오로라 배경의 두 번째·세 번째 색 */
const APP_LABELS = {
  user:  { title: '학생 · 교직원 포털', heading: '학생·교직원', badge: '학생/교직원', color: '#1a56db', gradient: 'linear-gradient(135deg, #1a56db 0%, #003670 100%)', blobA: '#1a56db', blobB: '#6d28d9' },
  mid:   { title: '중간관리자 포털',     heading: '중간관리자', badge: '학과 담당자',   color: '#7c3aed', gradient: 'linear-gradient(135deg, #8b5cf6 0%, #4c1d95 100%)', blobA: '#7c3aed', blobB: '#2563eb'  },
  admin: { title: '관리자 포털',        heading: '관리자',     badge: '관리자 전용',  color: '#0f9d58', gradient: 'linear-gradient(135deg, #16a34a 0%, #065f46 100%)', blobA: '#0f9d58', blobB: '#0ea5e9' },
  dev:   { title: '시스템 콘솔',        heading: '시스템 콘솔', badge: '개발자',       color: '#0f172a', gradient: 'linear-gradient(135deg, #475569 0%, #0f172a 100%)', blobA: '#475569', blobB: '#1e293b'  },
};

const SAVE_ID_KEY = (appType: string) => `portal_saved_id_${appType}`;
const AUTO_LOGIN_KEY = (appType: string) => `portal_autologin_${appType}`;

function readSaved(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** 44px 터치 영역을 가진 커스텀 체크박스 */
function CheckRow({ checked, onToggle, color, children }: { checked: boolean; onToggle: () => void; color: string; children: ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="press inline-flex items-center gap-2 h-11 pr-2 -ml-1 pl-1 rounded-lg select-none"
    >
      <span
        className="w-[20px] h-[20px] rounded-[7px] border-2 flex items-center justify-center transition-colors shrink-0"
        style={{ borderColor: checked ? color : '#cbd5e1', background: checked ? color : '#fff' }}
      >
        {checked && <Check size={12} strokeWidth={3} className="text-white" />}
      </span>
      <span className="text-[13.5px] font-semibold text-ink-2">{children}</span>
    </button>
  );
}

export default function PortalLogin({ appType, onLogin, onLogoTap, forgotPasswordUrl, demoAccounts }: Props) {
  const label = APP_LABELS[appType];
  const [showDemo, setShowDemo] = useState(false);
  const [userId, setUserId]     = useState(() => readSaved(SAVE_ID_KEY(appType)) ?? '');
  const [password, setPassword] = useState('');
  const [saveId, setSaveId]     = useState(() => Boolean(readSaved(SAVE_ID_KEY(appType))));
  const [autoLogin, setAutoLogin] = useState(() => Boolean(readSaved(AUTO_LOGIN_KEY(appType))));
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPw, setShowPw]     = useState(false);
  const autoLoginTriedRef = useRef(false);

  // 자동 로그인: 마운트 시 1회만 시도. 실패하면 저장된 자격 증명을 지운다.
  useEffect(() => {
    if (autoLoginTriedRef.current) return;
    autoLoginTriedRef.current = true;
    const raw = readSaved(AUTO_LOGIN_KEY(appType));
    if (!raw) return;
    try {
      // localStorage 는 신뢰할 수 없으므로 형태를 검증한 뒤 사용 (데모용 자동 로그인 — 비밀번호가 평문 저장됨)
      const parsed: unknown = JSON.parse(raw);
      const id = typeof parsed === 'object' && parsed !== null && typeof (parsed as { id?: unknown }).id === 'string' ? (parsed as { id: string }).id : '';
      const pw = typeof parsed === 'object' && parsed !== null && typeof (parsed as { pw?: unknown }).pw === 'string' ? (parsed as { pw: string }).pw : '';
      const ok = id.length > 0 && id.length <= 64 && pw.length > 0 && pw.length <= 128 && onLogin(id, pw);
      if (!ok) localStorage.removeItem(AUTO_LOGIN_KEY(appType));
    } catch {
      localStorage.removeItem(AUTO_LOGIN_KEY(appType));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appType]);

  const toggleAutoLogin = () => {
    setAutoLogin(v => {
      if (!v) setSaveId(true);
      return !v;
    });
  };

  const handleLogin = async () => {
    if (!userId.trim() || !password.trim()) {
      setError('아이디(학번)와 비밀번호를 입력하세요.');
      return;
    }
    setLoading(true);
    setError('');
    await new Promise(r => setTimeout(r, 600));
    const ok = onLogin(userId.trim(), password.trim());
    if (ok) {
      if (saveId || autoLogin) localStorage.setItem(SAVE_ID_KEY(appType), userId.trim());
      else localStorage.removeItem(SAVE_ID_KEY(appType));
      if (autoLogin) localStorage.setItem(AUTO_LOGIN_KEY(appType), JSON.stringify({ id: userId.trim(), pw: password.trim() }));
      else localStorage.removeItem(AUTO_LOGIN_KEY(appType));
    } else {
      setError('아이디 또는 비밀번호가 올바르지 않습니다.');
    }
    setLoading(false);
  };

  const fillDemo = (a: DemoAccount) => {
    setUserId(a.id);
    setPassword(a.pw);
    setError('');
  };

  return (
    <div
      className="aurora min-h-screen min-h-[100dvh] flex flex-col overflow-hidden"
      style={{ ['--aurora-a' as string]: label.color, ['--aurora-b' as string]: label.blobB, ['--aurora-c' as string]: '#06b6d4' }}
    >
      {/* 배경 장식: 모핑 블롭 */}
      <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="blob absolute -top-28 -right-24 w-[380px] h-[380px] opacity-50 blur-3xl" style={{ background: `linear-gradient(135deg, ${label.color}, #06b6d4)` }} />
        <div className="blob absolute top-[46%] -left-32 w-[340px] h-[340px] opacity-40 blur-3xl" style={{ background: `linear-gradient(135deg, ${label.blobB}, ${label.color})`, animationDelay: '-5s' }} />
      </div>

      {/* 상단 바 */}
      <div className="relative flex items-center justify-between px-5 h-14" style={{ marginTop: 'var(--safe-top)' }}>
        <div className="flex items-center gap-2.5">
          <img src="/logo-light.jpg" alt="수원대학교 로고" width={30} height={30} className="w-[30px] h-[30px] rounded-full object-cover ring-2 ring-white/30" />
          <div className="text-[13.5px] font-extrabold text-white">수원대학교</div>
        </div>
        <span className="text-[11.5px] font-extrabold px-3 h-7 inline-flex items-center rounded-full glass-ink text-white">
          {label.badge}
        </span>
      </div>

      {/* 큰 제목 (카드 밖, 흰 글자) */}
      <div className="relative px-6 pt-8 pb-6 max-w-md w-full mx-auto animate-fade-up">
        <p className="text-[12.5px] font-bold text-white/60">교내 시설관리 서비스</p>
        <h1 className="mt-2 display-xl text-[40px] text-white">{label.heading}<br /><span className="aurora-text">{appType === 'dev' ? '콘솔 로그인' : '포털 로그인'}</span></h1>
      </div>

      {/* 카드 */}
      <div className="relative flex-1 flex flex-col justify-start px-4 pb-6">
        <div className="bg-white/[.96] backdrop-blur-2xl rounded-[32px] shadow-float ring-1 ring-white/60 overflow-hidden max-w-md w-full mx-auto animate-pop text-ink">
          <div className="px-6 pt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={onLogoTap}
              aria-label="수원대학교 로고"
              tabIndex={onLogoTap ? 0 : -1}
              className={`relative rounded-leaf shrink-0 ${onLogoTap ? 'press' : 'cursor-default'}`}
            >
              <img src="/logo-dark.jpg" alt="" width={48} height={48} className="relative w-12 h-12 rounded-leaf object-cover shadow-card" />
            </button>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-ink">{label.title}</p>
              <p className="text-[12.5px] text-ink-3 font-semibold mt-0.5">학번 또는 아이디로 로그인하세요</p>
            </div>
          </div>

          <form
            className="px-6 pt-4 pb-3 space-y-4"
            onSubmit={e => { e.preventDefault(); void handleLogin(); }}
            noValidate
          >
            <Field label="학번 / 아이디">
              <div className="relative">
                <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4 pointer-events-none" />
                <Input
                  type="text"
                  className="pl-11 h-[52px]"
                  placeholder="학번 또는 아이디 입력"
                  value={userId}
                  onChange={e => { setUserId(e.target.value); setError(''); }}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
            </Field>

            <Field label="비밀번호">
              <div className="relative">
                <KeyRound size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4 pointer-events-none" />
                <Input
                  type={showPw ? 'text' : 'password'}
                  className="pl-11 pr-12 h-[52px]"
                  placeholder="비밀번호 입력"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? '비밀번호 숨기기' : '비밀번호 보기'}
                  aria-pressed={showPw}
                  className="press absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-ink-4 hover:text-ink-2 hover:bg-white"
                >
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>

            <div className="flex items-center gap-4 flex-wrap -mt-1 px-1">
              <CheckRow checked={saveId} onToggle={() => setSaveId(v => !v)} color={label.color}>아이디 저장</CheckRow>
              <CheckRow checked={autoLogin} onToggle={toggleAutoLogin} color={label.color}>자동 로그인</CheckRow>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 px-4 py-3 rounded-2xl bg-red-50 animate-pop">
                <CircleAlert size={15} className="shrink-0 mt-0.5 text-danger" />
                <p className="text-[12.5px] font-semibold text-danger leading-relaxed">{error}</p>
              </div>
            )}

            <Button type="submit" size="lg" full loading={loading} color={label.color} icon={<LogIn size={18} />}>
              {loading ? '로그인 중…' : '로그인'}
            </Button>
          </form>

          {/* Demo accounts */}
          {demoAccounts && demoAccounts.length > 0 && (
            <div className="px-6 pb-2">
              <button
                type="button"
                onClick={() => setShowDemo(v => !v)}
                aria-expanded={showDemo}
                className="press w-full h-11 flex items-center justify-between rounded-full px-4 text-[13px] font-bold text-ink-3 hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: label.color }} />
                  데모 계정 {demoAccounts.length}개
                </span>
                <ChevronDown size={16} className={`transition-transform ${showDemo ? 'rotate-180' : ''}`} />
              </button>
              {showDemo && (
                <div className="mt-1 grid grid-cols-2 gap-1.5 animate-fade-up">
                  {demoAccounts.map(a => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => fillDemo(a)}
                      className="press text-left px-3.5 py-2.5 min-h-[44px] rounded-2xl bg-white shadow-card border border-line/60 hover:-translate-y-0.5 hover:shadow-float transition"
                    >
                      <div className="text-[12.5px] font-extrabold text-ink truncate">
                        {a.id} <span className="text-ink-4 font-semibold">/ {a.pw}</span>
                      </div>
                      {a.label && <div className="text-[11px] text-ink-3 mt-0.5 truncate">{a.label}</div>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Footer links */}
          <div className="px-6 pb-4 pt-1">
            <div className="flex items-center justify-center text-[12px] font-semibold text-ink-4">
              <button type="button" className="h-10 px-2.5 hover:text-ink-2 transition">아이디 찾기</button>
              <span aria-hidden className="text-line-strong">|</span>
              <button
                type="button"
                className="h-10 px-2.5 hover:text-ink-2 transition"
                onClick={() => forgotPasswordUrl && window.open(forgotPasswordUrl, '_blank', 'noopener')}
              >비밀번호 찾기</button>
              <span aria-hidden className="text-line-strong">|</span>
              <button type="button" className="h-10 px-2.5 hover:text-ink-2 transition">계정 문의</button>
            </div>
          </div>
        </div>
      </div>

      <div className="relative pb-6 text-center safe-bottom">
        <p className="text-[11.5px] font-semibold text-white/45">© 2026 University of Suwon · 교내 시설관리 서비스</p>
      </div>
    </div>
  );
}
