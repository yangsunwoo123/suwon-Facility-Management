import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ExternalLink, SquareTerminal } from 'lucide-react';
import { Button } from '../components/ui';
import { BUILDINGS, DEPARTMENTS, ZONES } from '../data/campus';
import PhoneMock from './landing/PhoneMock';
import AdminMock from './landing/AdminMock';
import DemoAccounts from './landing/DemoAccounts';
import { CAMPUS_PHOTOS, FEATURES, ROLES, STEPS } from './landing/data';

const WRAP = 'mx-auto w-full max-w-[1120px] px-4 sm:px-6';
const NAVY = '#003670';
const MAIN_ACTION = '신고 앱 열기';
const NAV_LINKS = [
  { href: '#flow', label: '처리 흐름' },
  { href: '#features', label: '기능' },
  { href: '#photos', label: '캠퍼스 사진' },
  { href: '#accounts', label: '데모 계정' },
];

const enter = (i: number) => ({ '--i': i } as CSSProperties);

function SectionHead({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="max-w-[680px] mb-10 sm:mb-12">
      <h2 className="serif text-[30px] sm:text-[38px] text-ink">{title}</h2>
      {desc && <p className="mt-4 text-[16px] sm:text-[17.5px] text-ink-3 leading-relaxed">{desc}</p>}
    </div>
  );
}

/**
 * 랜딩 — 2026-12 "Plain Campus" v2.
 * 설치한 네 스킬(frontend-design, impeccable, tasteskill, ui-ux-pro-max)의 규칙으로 다시 그림:
 * h1은 범주를 말하고, 수치는 문장으로, 사진 아래 캡션 없음, 섹션별 스크롤 리빌 없음(히어로 입장 1회),
 * 대담함은 히어로 네이비 패널 한 곳. 제목은 함렛(명조), 본문은 Pretendard.
 */
export default function LandingPage() {
  const navigate = useNavigate();
  const [photo, setPhoto] = useState(0);

  // 오버스크롤 때도 흰 배경이 이어지게 body 배경을 바꾼다 (앱 화면으로 가면 복원)
  useEffect(() => {
    document.body.classList.add('landing-canvas');
    return () => document.body.classList.remove('landing-canvas');
  }, []);

  const departments = DEPARTMENTS.map(d => d.name).join(', ');

  return (
    <div className="min-h-screen bg-white text-ink overflow-x-hidden">
      {/* ── Nav ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white border-b border-line" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className={`${WRAP} h-14 flex items-center gap-6`}>
          <a href="#top" className="flex items-center gap-2.5 min-w-0 shrink-0 rounded-lg" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <img src="/logo-dark.jpg" alt="수원대학교 로고" width={32} height={32} className="w-8 h-8 rounded-full object-cover shrink-0" />
            <span className="text-[15px] sm:text-[16px] font-bold tracking-tight truncate">수원대학교 시설관리</span>
          </a>
          <nav aria-label="페이지 안 이동" className="hidden md:flex items-center gap-6 ml-2">
            {NAV_LINKS.map(l => (
              <a key={l.href} href={l.href} className="link-draw text-[14.5px] font-semibold text-ink-2 hover:text-ink">{l.label}</a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <Button size="sm" variant="ghost" onClick={() => navigate('/admin')} className="hidden sm:inline-flex">관리자</Button>
            <Button size="sm" color={NAVY} onClick={() => navigate('/user')}>{MAIN_ACTION}</Button>
          </div>
        </div>
      </header>

      {/* ── Hero: 첫 화면을 혼자 채운다. 왼쪽 글, 오른쪽 네이비 패널 위의 앱 ── */}
      <section id="top" aria-labelledby="hero-title">
        <div className={`${WRAP} lg:min-h-[calc(100svh-56px)] grid grid-cols-1 lg:grid-cols-2 items-center gap-10 lg:gap-0 pt-10 pb-6 lg:py-0`}>
          <div className="min-w-0 lg:pr-14 lg:py-16">
            <h1 id="hero-title" className="display-xl text-[44px] sm:text-[56px] lg:text-[64px] text-ink">
              <span className="block enter" style={enter(0)}>수원대학교</span>
              <span className="block enter" style={enter(1)}>시설 신고 앱</span>
            </h1>
            <p className="enter mt-7 text-[17px] sm:text-[19px] text-ink-2 leading-relaxed max-w-[520px]" style={enter(2)}>
              고장 난 곳을 사진 한 장으로 신고합니다. AI가 신고서를 쓰고 담당 부서를 정하면,
              처리 상황이 내 앱으로 바로 옵니다.
            </p>
            <div className="enter mt-9 flex flex-col sm:flex-row gap-3" style={enter(3)}>
              <Button size="lg" color={NAVY} onClick={() => navigate('/user')}>{MAIN_ACTION}</Button>
              <Button size="lg" variant="outline" onClick={() => navigate('/admin')}>관리자 데모 보기</Button>
            </div>
            <p className="enter mt-10 text-[15px] text-ink-3 leading-relaxed" style={enter(4)}>
              캠퍼스 건물 {BUILDINGS.length}동, {ZONES.length}개 구역의 신고를 {DEPARTMENTS.length}개 부서가 나눠 처리합니다.
            </p>
          </div>

          <div className="relative min-w-0 on-dark lg:self-stretch flex items-center">
            <div aria-hidden className="absolute inset-0 rounded-[28px] lg:rounded-r-none lg:rounded-l-[36px] lg:-right-[max(24px,calc((100vw-1120px)/2+24px))]"
              style={{ background: NAVY }} />
            <div className="relative w-full px-6 py-12 sm:px-14 sm:py-16 lg:px-16 lg:py-20 enter-settle">
              <PhoneMock />
            </div>
          </div>
        </div>
      </section>

      {/* ── 처리 흐름 + 관리자 화면 ─────────────────────────── */}
      <section id="flow" className="border-t border-line scroll-mt-14">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="신고 한 건이 처리되는 길"
            desc="접수부터 완료까지 세 역할이 각자의 앱에서 이어받습니다. 오른쪽은 관리자 앱에서 신고를 처리하는 화면입니다." />
          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-10 lg:gap-14 items-start">
            <ol className="divide-y divide-line border-y border-line">
              {STEPS.map(s => (
                <li key={s.n} className="py-6 flex gap-5">
                  <span className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white text-[15px] font-bold" style={{ background: s.color }}>{s.n}</span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink-3">{s.who}</p>
                    <h3 className="mt-1 text-[21px] font-bold text-ink">{s.title}</h3>
                    <p className="mt-2 text-[15px] text-ink-3 leading-relaxed">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div>
              <AdminMock />
              <p className="mt-5 text-[14px] text-ink-3 leading-relaxed">{departments}, 네 부서가 신고를 나눠 받습니다.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 기능 ─────────────────────────────────────────────── */}
      <section id="features" className="border-t border-line scroll-mt-14">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="앱이 하는 다섯 가지 일"
            desc="신고 접수부터 예방 점검까지, 다섯 가지 모두 지금 앱에서 동작합니다." />
          <ul className="border-t border-line">
            {FEATURES.map(f => (
              <li key={f.id}
                className="border-b border-line py-7 sm:py-8 grid gap-5 md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr_300px] md:gap-8 items-start">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: NAVY }}>
                    <f.icon size={20} />
                  </span>
                  <h3 className="text-[19px] sm:text-[20px] font-bold text-ink leading-snug">{f.title}</h3>
                </div>
                <div>
                  <p className="text-[17px] font-bold text-ink leading-snug">{f.benefit}</p>
                  <p className="mt-2 text-[15px] text-ink-3 leading-relaxed">{f.how}</p>
                </div>
                {f.photo && (
                  <div className="relative overflow-hidden rounded-xl aspect-[3/2] bg-surface-3">
                    <img src={f.photo} alt={f.photoAlt ?? ''} width={1000} height={667} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 캠퍼스 사진: 작은 사진을 누르면 큰 사진이 바뀐다 ───── */}
      <section id="photos" className="bg-surface-2 border-t border-line scroll-mt-14">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="실제 캠퍼스 사진으로 시험했습니다"
            desc="캠퍼스에서 직접 찍은 사진에 AI로 파손 상황을 합성한 예시 사진입니다. 이 사진들로 AI 판독과 신고 흐름을 시험했습니다. 작은 사진을 누르면 크게 볼 수 있습니다." />
          <div className="relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-[21/9] bg-surface-3">
            <img key={CAMPUS_PHOTOS[photo].src} src={CAMPUS_PHOTOS[photo].src} alt={`수원대학교 ${CAMPUS_PHOTOS[photo].cap}`}
              width={1000} height={667} decoding="async" className="photo-in absolute inset-0 w-full h-full object-cover" />
          </div>
          <ul className="mt-4 grid grid-cols-4 gap-3 lg:grid-cols-8" aria-label="캠퍼스 사진 고르기">
            {CAMPUS_PHOTOS.map((p, i) => (
              <li key={p.src}>
                <button type="button" onClick={() => setPhoto(i)} aria-pressed={i === photo} aria-label={`${p.cap} 사진 보기`}
                  className={`zoom press block w-full relative overflow-hidden rounded-xl aspect-[4/3] bg-surface-3 ring-offset-2 ring-offset-surface-2 ${i === photo ? 'ring-2' : 'ring-0'}`}
                  style={{ ['--tw-ring-color' as string]: NAVY }}>
                  <img src={p.src} alt="" width={1000} height={667} loading="lazy" decoding="async"
                    className={`absolute inset-0 w-full h-full object-cover ${i === photo ? '' : 'opacity-90'}`} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 역할별 앱 + 데모 계정 ───────────────────────────── */}
      <section id="accounts" className="border-t border-line scroll-mt-14">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="역할에 맞는 앱" desc="같은 데이터를 역할에 따라 다른 화면으로 봅니다. 로그인에 쓸 데모 계정은 아래 표에 있습니다." />
          <ul className="border-t border-line">
            {ROLES.map(r => (
              <li key={r.key} className="border-b border-line">
                <button type="button" onClick={() => navigate(r.path)}
                  className="press arrow-go w-full text-left py-6 flex items-start gap-4 sm:gap-6 hover:bg-surface-2 -mx-2 px-2 rounded-xl">
                  <span aria-hidden className="mt-2.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ background: r.color }} />
                  <span className="flex-1 min-w-0 grid sm:grid-cols-[200px_1fr] gap-1 sm:gap-6 items-baseline">
                    <span className="text-[21px] font-bold text-ink">{r.title}</span>
                    <span className="min-w-0">
                      <span className="block text-[15px] text-ink-2">{r.desc}</span>
                      <span className="block mt-1 text-[13.5px] text-ink-3">{r.chips.join(', ')}</span>
                    </span>
                  </span>
                  <ChevronRight size={20} className="arrow mt-1.5 text-ink-3 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-16">
            <DemoAccounts />
            <button type="button" onClick={() => navigate('/dev')}
              className="press arrow-go mt-4 inline-flex items-center gap-1.5 h-11 px-3 -mx-3 rounded-lg text-[14px] font-semibold text-ink-3 hover:text-ink hover:bg-surface-2">
              <SquareTerminal size={16} /> 시스템 콘솔 <ChevronRight size={15} className="arrow" />
            </button>
          </div>
        </div>
      </section>

      {/* ── 클로즈 + 푸터 ────────────────────────────────────── */}
      <footer className="border-t border-line">
        <div className={`${WRAP} py-16 sm:py-24 grid md:grid-cols-[1fr_auto] gap-8 items-center`}>
          <div>
            <h2 className="serif text-[30px] sm:text-[38px] text-ink">데모 계정으로 바로 열리는 앱</h2>
            <p className="mt-4 text-[16px] sm:text-[17.5px] text-ink-3 leading-relaxed">아이디 user1, 비밀번호 1234로 학생 앱에 들어갈 수 있습니다.</p>
          </div>
          <Button size="lg" color={NAVY} onClick={() => navigate('/user')} className="w-full md:w-auto md:px-10">{MAIN_ACTION}</Button>
        </div>
        <div className="border-t border-line">
          <div className={`${WRAP} py-10 grid sm:grid-cols-3 gap-8 text-[14px]`}>
            <div className="flex items-start gap-3">
              <img src="/logo-dark.jpg" alt="" width={32} height={32} className="w-8 h-8 rounded-full object-cover" />
              <div className="leading-relaxed">
                <p className="font-bold text-ink">수원대학교 시설관리</p>
                <p className="text-ink-3 mt-0.5">교내 시설 이상 신고 서비스</p>
                <p className="text-ink-3">© 2026 University of Suwon</p>
              </div>
            </div>
            <ul className="space-y-2">
              {ROLES.map(r => (
                <li key={r.key}><a href={r.path} onClick={e => { e.preventDefault(); navigate(r.path); }} className="link-draw text-ink-2 hover:text-ink">{r.title} 앱</a></li>
              ))}
              <li><a href="/dev" onClick={e => { e.preventDefault(); navigate('/dev'); }} className="link-draw text-ink-2 hover:text-ink">시스템 콘솔</a></li>
            </ul>
            <div className="leading-relaxed text-ink-3">
              <a href="https://github.com/yangsunwoo123/suwon-Facility-Management" target="_blank" rel="noreferrer"
                className="link-draw inline-flex items-center gap-1.5 text-ink-2 hover:text-ink">GitHub 저장소 <ExternalLink size={14} /></a>
              <p className="mt-3">사진은 2025년 11월 수원대학교 캠퍼스에서 직접 촬영했습니다.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
