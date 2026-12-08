import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, ExternalLink, Sparkles, SquareTerminal } from 'lucide-react';
import { Button } from '../components/ui';
import PhoneMock from './landing/PhoneMock';
import DemoAccounts from './landing/DemoAccounts';
import Reveal from './landing/Reveal';
import { FEATURES, ROLES, STEPS } from './landing/data';

const WRAP = 'mx-auto w-full max-w-[1120px] px-4 sm:px-6';

/** 히어로 아래 성과 지표 — 기술 스택 나열 대신 "무엇이 얼마나 좋아지는지" */
const STATS = [
  { n: '10초', label: '사진 한 장 신고' },
  { n: '19개', label: 'AI 보조 글쓰기·판독 기능' },
  { n: '3역할', label: '학생·중간관리자·관리자 앱' },
  { n: '26동', label: '캠퍼스 건물 지도·QR·GPS' },
];

function SectionHead({ eyebrow, title, desc, center }: { eyebrow: string; title: string; desc?: string; center?: boolean }) {
  return (
    <Reveal className={`max-w-[680px] mb-10 sm:mb-14 ${center ? 'mx-auto text-center' : ''}`}>
      <p className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/10 text-[12px] font-extrabold text-cyan-300 ring-1 ring-white/10">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]" />{eyebrow}
      </p>
      <h2 className="mt-5 display-xl text-[32px] sm:text-[46px] text-white">{title}</h2>
      {desc && <p className="mt-5 text-[15.5px] sm:text-[17px] text-white/60 leading-relaxed">{desc}</p>}
    </Reveal>
  );
}

/**
 * 랜딩 — 2026-12 "Expressive Aurora" 리디자인.
 * 다크 캔버스 + 오로라 메시(다크 모드가 기본값이 된 트렌드), 초대형 가변 서체(bold type),
 * Liquid Glass 식 떠 있는 알약 내비, Material 3 Expressive 식 비대칭 모서리·모핑 블롭.
 */
export default function LandingPage() {
  const navigate = useNavigate();

  // 오버스크롤 때도 어두운 캔버스가 이어지게 body 배경을 바꾼다 (앱 화면으로 가면 복원)
  useEffect(() => {
    document.body.classList.add('dark-canvas');
    return () => document.body.classList.remove('dark-canvas');
  }, []);

  return (
    <div className="min-h-screen bg-[#070b16] text-white overflow-x-hidden">
      {/* ── Nav ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className={`${WRAP} pt-3`}>
          <div className="glass-ink rounded-full h-14 pl-2 pr-2 flex items-center justify-between gap-3">
            <a href="/" className="flex items-center gap-2.5 min-w-0 press rounded-full pl-1" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <img src="/logo-light.jpg" alt="수원대학교 로고" width={36} height={36} className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-white/20" />
              <span className="text-[15px] sm:text-[16px] font-extrabold tracking-tight truncate">수원대학교 시설관리</span>
            </a>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button size="sm" variant="glass" onClick={() => navigate('/admin')} className="hidden sm:inline-flex">관리자</Button>
              <Button size="sm" variant="light" onClick={() => navigate('/user')} icon={<ArrowRight size={15} />}>앱 열기</Button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────── */}
      <section className="aurora -mt-[72px] pt-[72px] overflow-hidden rounded-b-[48px] sm:rounded-b-[64px]" style={{ ['--aurora-a' as string]: '#1a56db', ['--aurora-b' as string]: '#7c3aed', ['--aurora-c' as string]: '#06b6d4' }}>
        <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none overflow-hidden">
          <div className="blob absolute -top-24 right-[-8%] w-[520px] h-[520px] opacity-40 blur-3xl" style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }} />
          <div className="blob absolute bottom-[-20%] left-[-10%] w-[460px] h-[460px] opacity-30 blur-3xl" style={{ background: 'linear-gradient(135deg, #1a56db, #f0abfc)', animationDelay: '-6s' }} />
        </div>
        <div className={`${WRAP} relative pt-16 pb-24 sm:pt-28 sm:pb-32 grid lg:grid-cols-[1.1fr_.9fr] gap-16 lg:gap-8 items-center`}>
          <div className="animate-fade-up" style={{ animationDuration: '.6s' }}>
            <span className="inline-flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full glass-ink text-[12.5px] font-bold text-white/85">
              <span className="w-6 h-6 rounded-full ai-gradient text-white flex items-center justify-center"><Sparkles size={12} /></span>
              2026 AI 챌린저 · 수원대학교
            </span>
            <h1 className="mt-7 display-xl text-[46px] sm:text-[68px] lg:text-[84px] text-white">
              <span className="aurora-text">사진 한 장</span>으로<br />끝나는<br className="sm:hidden" /> 캠퍼스<br className="hidden sm:block" /> 시설 신고
            </h1>
            <p className="mt-7 text-[16.5px] sm:text-[19px] text-white/65 leading-relaxed max-w-[560px]">
              고장 난 곳을 찍기만 하면 AI가 신고서를 써 주고, 같은 신고는 하나로 합치고,
              처리 상황은 실시간으로 알려 드립니다.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-3">
              <Button size="lg" variant="light" onClick={() => navigate('/user')} icon={<ArrowRight size={18} />}>학생·교직원으로 시작</Button>
              <Button size="lg" variant="glass" onClick={() => navigate('/admin')}>관리자 데모</Button>
            </div>
            <dl className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {STATS.map((s, i) => (
                <div key={s.label} className={`glass-ink px-4 py-4 ${i % 2 ? 'rounded-leaf-r' : 'rounded-leaf'}`}>
                  <dd className="display-xl text-[32px] sm:text-[36px] text-white">{s.n}</dd>
                  <dt className="mt-1.5 text-[12px] font-bold text-white/55 leading-snug break-keep">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:pl-6 animate-fade-up" style={{ animationDelay: '150ms', animationDuration: '.7s' }}>
            <PhoneMock />
          </div>
        </div>
      </section>

      {/* ── Features (bento) ─────────────────────────────────── */}
      <section className="relative">
        <div className={`${WRAP} py-20 sm:py-28`}>
          <SectionHead eyebrow="2학기 업데이트" title="무엇이 달라졌나"
            desc="1학기의 신고·대관 흐름 위에 AI와 실시간 동기화를 얹었습니다. 다섯 가지 모두 지금 앱에서 동작합니다." />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {FEATURES.map((f, i) => {
              const hero = i === 0;
              return (
                <Reveal as="li" key={f.id} delay={i * 70}
                  className={`${i < 3 ? 'lg:col-span-2' : 'lg:col-span-3'} group relative rounded-[32px] p-6 sm:p-7 flex flex-col gap-6 overflow-hidden transition hover:-translate-y-1 ${hero ? 'text-white sheen' : 'glass-ink'}`}
                  style={hero ? { background: `linear-gradient(135deg, ${f.color}, #1e1b4b)`, boxShadow: `0 30px 70px -30px ${f.color}` } : undefined}
                >
                  {!hero && <span aria-hidden className="absolute -right-12 -top-12 w-40 h-40 rounded-full opacity-0 group-hover:opacity-100 transition duration-500 blur-2xl" style={{ background: f.color + '66' }} />}
                  {hero && <span aria-hidden className="blob absolute -right-10 -bottom-16 w-48 h-48 bg-white/15 blur-md" />}
                  <div className="relative flex items-center justify-between">
                    <span className="w-14 h-14 rounded-leaf flex items-center justify-center ring-1 ring-white/15" style={hero ? { background: 'rgba(255,255,255,.18)', color: '#fff' } : { background: f.color + '26', color: f.color === '#0f172a' ? '#fff' : f.color }}>
                      <f.icon size={26} />
                    </span>
                    <span className={`display text-[13px] font-extrabold tabular-nums ${hero ? 'text-white/70' : 'text-white/35'}`}>0{i + 1}</span>
                  </div>
                  <div className="relative mt-auto">
                    <h3 className="display text-[22px] sm:text-[24px] font-extrabold text-white">{f.title}</h3>
                    <p className={`mt-3 text-[15.5px] font-bold leading-snug ${hero ? 'text-white/90' : 'text-white/80'}`}>{f.benefit}</p>
                    <p className={`mt-2 text-[13.5px] leading-relaxed ${hero ? 'text-white/70' : 'text-white/50'}`}>{f.how}</p>
                  </div>
                </Reveal>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Workflow ─────────────────────────────────────────── */}
      <section className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        <div className={`${WRAP} py-20 sm:py-28`}>
          <SectionHead eyebrow="처리 흐름" title="세 역할, 한 흐름" desc="신고 한 건이 접수부터 완료까지 어디를 지나는지, 세 역할이 각자의 앱에서 이어받습니다." />
          <ol className="relative grid md:grid-cols-3 gap-4">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 110} className="relative glass-ink rounded-[32px] p-6 sm:p-7 flex flex-col gap-6 overflow-hidden">
                <span aria-hidden className="absolute -right-16 -top-16 w-48 h-48 rounded-full blur-3xl opacity-40" style={{ background: s.color }} />
                <div className="relative flex items-center justify-between">
                  <span className="sheen relative w-14 h-14 rounded-leaf flex items-center justify-center text-white" style={{ background: s.color, boxShadow: `0 16px 32px -12px ${s.color}` }}>
                    <s.icon size={24} />
                  </span>
                  <span className="display-xl text-[44px] text-white/15">0{s.n}</span>
                </div>
                <div className="relative">
                  <p className="text-[12.5px] font-extrabold" style={{ color: s.color === '#0f172a' ? '#fff' : s.color }}>{s.who}</p>
                  <h3 className="mt-1 display text-[28px] font-extrabold text-white">{s.title}</h3>
                  <p className="mt-2.5 text-[14.5px] text-white/60 leading-relaxed">{s.desc}</p>
                </div>
                {i < STEPS.length - 1 && (
                  <span aria-hidden className="hidden md:flex absolute right-[-22px] top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full glass-ink items-center justify-center text-white/70">
                    <ChevronRight size={18} />
                  </span>
                )}
              </Reveal>
            ))}
          </ol>
          <Reveal delay={300} className="mt-8 flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-white/60">
            <span className="text-white/40">처리 부서</span>
            {['환경관리팀 1~6구역', '전기팀', '소방팀', '일반관리팀'].map(d => (
              <span key={d} className="h-8 px-3 inline-flex items-center rounded-full glass-ink text-white/80">{d}</span>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Roles ────────────────────────────────────────────── */}
      <section>
        <div className={`${WRAP} py-20 sm:py-28`}>
          <SectionHead eyebrow="역할별 앱" title="역할에 맞는 앱으로 바로 들어가세요" center />
          <div className="grid md:grid-cols-3 gap-4">
            {ROLES.map((r, i) => (
              <Reveal key={r.key} delay={i * 100} className="group relative rounded-[36px] p-7 min-h-[360px] flex flex-col text-white overflow-hidden sheen hover:-translate-y-1 transition" >
                <span aria-hidden className="absolute inset-0 -z-10" style={{ background: r.gradient }} />
                <span aria-hidden className="blob absolute -right-12 -top-16 w-56 h-56 bg-white/15 blur-md" />
                <span aria-hidden className="absolute -left-10 -bottom-20 w-48 h-48 rounded-full bg-black/20 blur-2xl" />
                <h3 className="relative display-xl text-[34px]">{r.title}</h3>
                <p className="relative mt-3 text-[15px] font-semibold text-white/80 leading-relaxed">{r.desc}</p>
                <ul className="relative mt-5 flex flex-wrap gap-1.5">
                  {r.chips.map(c => (
                    <li key={c} className="text-[12px] font-bold h-7 px-2.5 inline-flex items-center rounded-full bg-white/15 ring-1 ring-white/20">{c}</li>
                  ))}
                </ul>
                <Button className="relative mt-auto" size="lg" full variant="light" onClick={() => navigate(r.path)} icon={<ArrowRight size={18} />}>열기</Button>
              </Reveal>
            ))}
          </div>
          <Reveal delay={320} className="mt-6 flex justify-center">
            <button type="button" onClick={() => navigate('/dev')} className="press inline-flex items-center gap-1.5 h-11 px-4 rounded-full text-[13.5px] font-bold text-white/55 hover:text-white hover:bg-white/10">
              <SquareTerminal size={16} /> 시스템 콘솔 <ChevronRight size={15} />
            </button>
          </Reveal>
        </div>
      </section>

      {/* ── Demo accounts ────────────────────────────────────── */}
      <section>
        <div className={`${WRAP} py-16 sm:py-24`}>
          <SectionHead eyebrow="데모" title="데모 계정" desc="발표·심사용 계정입니다. 모든 데이터는 데모 데이터이며 시스템 콘솔에서 초기화할 수 있습니다." />
          <Reveal><DemoAccounts /></Reveal>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer>
        <div className={`${WRAP} pb-10`}>
          <div className="glass-ink rounded-[28px] px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src="/logo-light.jpg" alt="" width={36} height={36} className="w-9 h-9 rounded-full object-cover ring-2 ring-white/15" />
              <div className="leading-tight">
                <p className="text-[14px] font-extrabold">수원대학교 시설관리</p>
                <p className="text-[12px] text-white/45 mt-0.5">© 2026 University of Suwon · 2학기 AI 챌린저</p>
              </div>
            </div>
            <a href="https://github.com/yangsunwoo123/suwon-Facility-Management" target="_blank" rel="noreferrer"
              className="press inline-flex items-center gap-1.5 h-11 px-4 rounded-full text-[13px] font-bold text-white bg-white/10 hover:bg-white/15 ring-1 ring-white/10">
              GitHub <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
