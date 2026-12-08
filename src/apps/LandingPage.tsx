import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, ExternalLink, SquareTerminal } from 'lucide-react';
import { Button } from '../components/ui';
import { BUILDINGS, DEPARTMENTS, ZONES } from '../data/campus';
import PhoneMock from './landing/PhoneMock';
import DemoAccounts from './landing/DemoAccounts';
import Reveal from './landing/Reveal';
import { CAMPUS_PHOTOS, FEATURES, ROLES, STEPS } from './landing/data';

const WRAP = 'mx-auto w-full max-w-[1120px] px-4 sm:px-6';
const NAVY = '#003670';

/** 히어로 아래 사실 — 전부 캠퍼스 데이터(campus.ts)에서 계산. 지어낸 수치 없음 */
const FACTS = [
  { n: `${BUILDINGS.length}동`, label: '캠퍼스 건물 지도' },
  { n: `${ZONES.length}구역`, label: '환경관리팀 담당 구역' },
  { n: `${DEPARTMENTS.length}개`, label: '처리 부서' },
  { n: '3개', label: '역할별 앱' },
];

function SectionHead({ title, desc }: { title: string; desc?: string }) {
  return (
    <Reveal className="max-w-[640px] mb-8 sm:mb-10">
      <h2 className="display text-[28px] sm:text-[36px] font-bold text-ink">{title}</h2>
      {desc && <p className="mt-3 text-[15.5px] sm:text-[17px] text-ink-3 leading-relaxed">{desc}</p>}
    </Reveal>
  );
}

/**
 * 랜딩 — 2026-12 "Plain Campus".
 * 흰 종이 위에 글과 사진만. 장식용 그라데이션·블롭·글라스·꼬리표(eyebrow)·장식 번호 없음.
 * 섹션은 1px 선으로 나누고, 강조는 교색(네이비·옐로)만 쓴다.
 */
export default function LandingPage() {
  const navigate = useNavigate();

  // 오버스크롤 때도 흰 배경이 이어지게 body 배경을 바꾼다 (앱 화면으로 가면 복원)
  useEffect(() => {
    document.body.classList.add('landing-canvas');
    return () => document.body.classList.remove('landing-canvas');
  }, []);

  return (
    <div className="min-h-screen bg-white text-ink overflow-x-hidden">
      {/* ── Nav ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/95 border-b border-line" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className={`${WRAP} h-14 flex items-center justify-between gap-3`}>
          <a href="/" className="flex items-center gap-2.5 min-w-0 press rounded-lg" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <img src="/logo-dark.jpg" alt="수원대학교 로고" width={32} height={32} className="w-8 h-8 rounded-full object-cover shrink-0" />
            <span className="text-[15px] sm:text-[16px] font-bold tracking-tight truncate">수원대학교 시설관리</span>
          </a>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button size="sm" variant="ghost" onClick={() => navigate('/admin')} className="hidden sm:inline-flex">관리자</Button>
            <Button size="sm" color={NAVY} onClick={() => navigate('/user')}>앱 열기</Button>
          </div>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────── */}
      <section>
        <div className={`${WRAP} pt-12 pb-16 sm:pt-20 sm:pb-24 grid lg:grid-cols-[1.05fr_.95fr] gap-14 lg:gap-10 items-center`}>
          <div className="animate-fade-up" style={{ animationDuration: '.6s' }}>
            <p className="text-[14px] font-semibold text-ink-3">수원대학교 교내 시설관리 · 2026 AI 챌린저</p>
            <h1 className="mt-5 display-xl text-[40px] sm:text-[60px] lg:text-[72px] text-ink">
              <span className="hl">사진 한 장</span>으로<br />끝나는 캠퍼스<br className="hidden sm:block" /> 시설 신고
            </h1>
            <p className="mt-6 text-[16.5px] sm:text-[18px] text-ink-2 leading-relaxed max-w-[540px]">
              고장 난 곳을 찍기만 하면 AI가 신고서를 써 주고, 같은 신고는 하나로 합치고,
              처리 상황은 실시간으로 알려 드립니다.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Button size="lg" color={NAVY} onClick={() => navigate('/user')} icon={<ArrowRight size={18} />}>학생·교직원으로 시작</Button>
              <Button size="lg" variant="outline" onClick={() => navigate('/admin')}>관리자 데모</Button>
            </div>
            <dl className="mt-12 grid grid-cols-2 sm:grid-cols-4 border-t border-line">
              {FACTS.map((s, i) => (
                <div key={s.label} className={`pt-4 pr-4 ${i > 0 ? 'sm:border-l sm:border-line sm:pl-4' : ''} ${i % 2 ? 'border-l border-line pl-4 sm:pl-4' : ''}`}>
                  <dd className="display text-[26px] sm:text-[30px] font-bold text-ink">{s.n}</dd>
                  <dt className="mt-1 text-[13px] text-ink-3 leading-snug break-keep">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:pl-4 animate-fade-up" style={{ animationDelay: '120ms', animationDuration: '.7s' }}>
            <PhoneMock />
          </div>
        </div>
      </section>

      {/* ── Campus photos ────────────────────────────────────── */}
      <section aria-label="수원대학교 캠퍼스 사진" className="border-t border-line">
        <div className={`${WRAP} py-14 sm:py-20`}>
          <Reveal>
            <figure>
              <div className="relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-[21/9] bg-surface-3">
                <img src={CAMPUS_PHOTOS[0].src} alt={`수원대학교 ${CAMPUS_PHOTOS[0].cap}`} width={1000} height={667} loading="lazy" decoding="async"
                  className="absolute inset-0 w-full h-full object-cover" />
              </div>
              <figcaption className="mt-3 text-[13.5px] text-ink-3">
                수원대학교 {CAMPUS_PHOTOS[0].cap}, 2025년 11월 촬영. 아래 사진들을 포함해 실제 캠퍼스 사진으로 AI 판독을 테스트했습니다.
              </figcaption>
            </figure>
          </Reveal>
          <ul className="mt-6 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-pl-4 sm:scroll-pl-0 lg:grid lg:grid-cols-5 lg:overflow-visible">
            {CAMPUS_PHOTOS.slice(1).map(p => (
              <li key={p.src} className="shrink-0 w-[56vw] max-w-[220px] lg:w-auto lg:max-w-none snap-start">
                <div className="relative overflow-hidden rounded-xl aspect-[4/3] bg-surface-3">
                  <img src={p.src} alt={`수원대학교 ${p.cap}`} width={1000} height={667} loading="lazy" decoding="async"
                    className="absolute inset-0 w-full h-full object-cover" />
                </div>
                <p className="mt-2 text-[13px] text-ink-3">{p.cap}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────── */}
      <section className="border-t border-line">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="무엇이 달라졌나"
            desc="1학기의 신고·대관 흐름 위에 AI와 실시간 동기화를 얹었습니다. 다섯 가지 모두 지금 앱에서 동작합니다." />
          <ul className="border-t border-line">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.id} delay={i * 60}
                className="border-b border-line py-7 sm:py-8 grid gap-5 md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr_300px] md:gap-8 items-start">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: NAVY }}>
                    <f.icon size={20} />
                  </span>
                  <h3 className="display text-[19px] sm:text-[21px] font-bold text-ink">{f.title}</h3>
                </div>
                <div>
                  <p className="text-[17px] font-bold text-ink leading-snug">{f.benefit}</p>
                  <p className="mt-2 text-[15px] text-ink-3 leading-relaxed">{f.how}</p>
                </div>
                {f.photo && (
                  <div className="relative overflow-hidden rounded-xl aspect-[3/2] bg-surface-3 lg:mt-0">
                    <img src={f.photo} alt={f.photoAlt ?? ''} width={1000} height={667} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                  </div>
                )}
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Workflow ─────────────────────────────────────────── */}
      <section className="bg-surface-2 border-t border-line">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="세 역할, 한 흐름" desc="신고 한 건이 접수부터 완료까지 어디를 지나는지, 세 역할이 각자의 앱에서 이어받습니다." />
          <ol className="grid md:grid-cols-3 gap-x-8 gap-y-8">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 90} className="pt-5 border-t-2" style={{ borderColor: s.color }}>
                <p className="text-[13.5px] font-bold" style={{ color: s.color === '#0f172a' ? '#334155' : s.color }}>{s.n}단계 · {s.who}</p>
                <h3 className="mt-2 display text-[24px] font-bold text-ink">{s.title}</h3>
                <p className="mt-2 text-[15px] text-ink-3 leading-relaxed">{s.desc}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={280} className="mt-10 pt-6 border-t border-line text-[14px] text-ink-3 leading-relaxed">
            <span className="font-bold text-ink-2">처리 부서</span> · {DEPARTMENTS.map(d => d.name).join(' · ')}
          </Reveal>
        </div>
      </section>

      {/* ── Roles ────────────────────────────────────────────── */}
      <section className="border-t border-line">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead title="역할에 맞는 앱으로 들어가세요" desc="같은 데이터를 역할에 따라 다른 화면으로 봅니다. 로그인에 쓸 데모 계정은 아래에 있습니다." />
          <ul className="border-t border-line">
            {ROLES.map((r, i) => (
              <Reveal as="li" key={r.key} delay={i * 70} className="border-b border-line">
                <button type="button" onClick={() => navigate(r.path)}
                  className="press w-full text-left py-6 flex items-start gap-4 sm:gap-6 hover:bg-surface-2 -mx-2 px-2 rounded-xl">
                  <span aria-hidden className="mt-2.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ background: r.color }} />
                  <span className="flex-1 min-w-0 grid sm:grid-cols-[200px_1fr] gap-1 sm:gap-6 items-baseline">
                    <span className="display text-[22px] font-bold text-ink">{r.title}</span>
                    <span className="min-w-0">
                      <span className="block text-[15px] text-ink-2">{r.desc}</span>
                      <span className="block mt-1 text-[13.5px] text-ink-3">{r.chips.join(' · ')}</span>
                    </span>
                  </span>
                  <ChevronRight size={20} className="mt-1.5 text-ink-3 shrink-0" />
                </button>
              </Reveal>
            ))}
          </ul>
          <Reveal delay={260} className="mt-5">
            <button type="button" onClick={() => navigate('/dev')} className="press inline-flex items-center gap-1.5 h-11 px-3 -mx-3 rounded-lg text-[14px] font-semibold text-ink-3 hover:text-ink hover:bg-surface-2">
              <SquareTerminal size={16} /> 시스템 콘솔 <ChevronRight size={15} />
            </button>
          </Reveal>
        </div>
      </section>

      {/* ── Demo accounts ────────────────────────────────────── */}
      <section className="bg-surface-2 border-t border-line">
        <div className={`${WRAP} py-16 sm:py-20`}>
          <SectionHead title="데모 계정" desc="발표·심사용 계정입니다. 모든 데이터는 데모 데이터이며 시스템 콘솔에서 초기화할 수 있습니다." />
          <Reveal><DemoAccounts /></Reveal>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="border-t border-line">
        <div className={`${WRAP} py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}>
          <div className="flex items-center gap-3">
            <img src="/logo-dark.jpg" alt="" width={32} height={32} className="w-8 h-8 rounded-full object-cover" />
            <div className="leading-tight">
              <p className="text-[14px] font-bold">수원대학교 시설관리</p>
              <p className="text-[12.5px] text-ink-3 mt-0.5">© 2026 University of Suwon · 2학기 AI 챌린저</p>
            </div>
          </div>
          <a href="https://github.com/yangsunwoo123/suwon-Facility-Management" target="_blank" rel="noreferrer"
            className="press inline-flex items-center gap-1.5 h-11 px-3 -mx-3 sm:mx-0 rounded-lg text-[14px] font-semibold text-ink-2 hover:bg-surface-2">
            GitHub 저장소 <ExternalLink size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
