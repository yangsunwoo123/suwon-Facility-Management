import { Bell, Camera, ChevronLeft, CloudCheck, Copy, MapPin, QrCode, Zap } from 'lucide-react';
import { AiBadge, Badge, PriorityBadge } from '../../components/ui';

/** 순수 CSS 폰 목업 — AI 사진 신고 카드 한 장을 보여 준다 (스크린샷 없음) */
export default function PhoneMock() {
  return (
    <div className="relative mx-auto w-full max-w-[390px]">
      {/* 뒤 광원 */}
      <div aria-hidden className="absolute -inset-10 -z-10 rounded-full blur-3xl opacity-70"
        style={{ background: 'radial-gradient(closest-side, rgba(109,40,217,.22), rgba(37,99,235,.14), transparent)' }} />

      {/* 프레임 */}
      <div className="relative rounded-[44px] bg-ink p-[10px] shadow-float ring-1 ring-black/40">
        <div aria-hidden className="absolute left-1/2 -translate-x-1/2 top-[10px] w-28 h-7 bg-ink rounded-b-2xl z-10" />
        <div className="relative rounded-[34px] bg-surface-2 overflow-hidden">
          {/* 상태 바 */}
          <div className="flex items-center justify-between px-6 pt-3.5 pb-1 text-[11px] font-bold text-ink">
            <span>9:41</span>
            <span className="inline-flex items-center gap-1 text-ok"><CloudCheck size={12} />실시간</span>
          </div>
          {/* 톱바 */}
          <div className="flex items-center gap-1 px-3 h-11">
            <span className="w-9 h-9 rounded-full flex items-center justify-center text-ink-2"><ChevronLeft size={20} /></span>
            <span className="text-[15px] font-extrabold text-ink">신고 작성</span>
            <span className="ml-auto inline-flex items-center gap-1 text-[10.5px] font-bold text-ink-3 bg-white border border-line rounded-full px-2 h-6">
              <QrCode size={11} />제1공학관 · 3F
            </span>
          </div>

          <div className="px-3 pb-4 space-y-2.5">
            {/* 사진 + 스캔 */}
            <div className="relative h-[150px] rounded-2xl overflow-hidden border border-line"
              style={{ background: 'linear-gradient(180deg,#e2e8f0 0%,#cbd5e1 55%,#94a3b8 100%)' }}>
              <div aria-hidden className="absolute inset-x-0 top-[62%] h-px bg-white/60" />
              <div aria-hidden className="absolute left-[18%] right-[18%] top-0 bottom-[38%] bg-[#dfe6ef] [clip-path:polygon(12%_0,88%_0,100%_100%,0_100%)]" />
              <div aria-hidden className="absolute left-[46%] top-[10%] w-[2px] h-[40%] bg-ink-3 rotate-[18deg]" />
              <div aria-hidden className="absolute left-[50%] top-[8%] w-[2px] h-[36%] bg-ink-2 -rotate-[22deg]" />
              <div className="absolute left-[38%] top-[4%] w-[26%] h-[44%] rounded-md border-2 border-dashed border-ai-to/80">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9.5px] font-extrabold text-white bg-ai-to rounded-full px-1.5 py-[1px]">노출 전선</span>
              </div>
              <div aria-hidden className="absolute left-0 right-0 h-[2px] bg-ai-to shadow-[0_0_14px_2px_rgba(37,99,235,.7)] animate-scan" />
              <div className="absolute left-2 bottom-2 inline-flex items-center gap-1 text-[10.5px] font-bold text-white/95 bg-ink/55 backdrop-blur rounded-full px-2 h-6">
                <Camera size={11} />1장 분석 중
              </div>
            </div>

            {/* AI 결과 카드 */}
            <div className="bg-white border border-line rounded-2xl p-3 shadow-card">
              <div className="flex items-center justify-between">
                <AiBadge label="AI 분석 완료" />
                <span className="text-[10.5px] font-bold text-ink-3">gemini-2.5-flash</span>
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] font-bold">
                <span className="text-ink-3">신뢰도</span><span className="ai-text">92%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                <div className="h-full w-[92%] rounded-full ai-gradient" />
              </div>

              <dl className="mt-3 space-y-2 text-[12.5px]">
                <div className="flex gap-2"><dt className="w-11 shrink-0 text-ink-4 font-bold">제목</dt><dd className="font-bold text-ink">3층 복도 천장 전선 노출</dd></div>
                <div className="flex gap-2 items-center"><dt className="w-11 shrink-0 text-ink-4 font-bold">분류</dt>
                  <dd className="flex gap-1.5 flex-wrap">
                    <Badge color="#d97706" bg="#fef3c7" icon={<Zap size={11} />}>전기/전력</Badge>
                    <Badge color="#0f172a" bg="#eef2f8" icon={<MapPin size={11} />}>전기팀</Badge>
                  </dd>
                </div>
                <div className="flex gap-2 items-center"><dt className="w-11 shrink-0 text-ink-4 font-bold">긴급도</dt><dd><PriorityBadge priority="high" /></dd></div>
              </dl>
            </div>

            {/* 중복 감지 */}
            <div className="flex items-center gap-2.5 bg-ai-soft border border-[#e4ddff] rounded-2xl px-3 py-2.5">
              <span className="w-8 h-8 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0"><Copy size={15} /></span>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-extrabold text-ai-ink">비슷한 신고 1건 발견</div>
                <div className="text-[11px] text-ink-3 truncate">어제 · 같은 건물 · "복도 전선 늘어짐"</div>
              </div>
              <span className="text-[11px] font-extrabold text-ai-ink whitespace-nowrap">저도 겪었어요</span>
            </div>

            <div className="h-11 rounded-2xl ai-gradient text-white text-[14px] font-extrabold flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(109,40,217,.6)]">
              신고 접수
            </div>
          </div>
        </div>
      </div>

      {/* 플로팅 카드 (데스크톱) */}
      <div className="hidden md:flex absolute -left-16 top-[26%] items-center gap-2.5 bg-ink text-white rounded-2xl px-3.5 py-2.5 shadow-float animate-fade-up" style={{ animationDelay: '500ms', animationDuration: '.7s' }}>
        <span className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center"><Bell size={15} /></span>
        <div className="leading-tight">
          <div className="text-[12px] font-extrabold">처리 완료</div>
          <div className="text-[11px] text-white/65">전기팀 · 방금</div>
        </div>
      </div>
      <div className="hidden md:flex absolute -right-12 bottom-[22%] items-center gap-2.5 bg-white border border-line rounded-2xl px-3.5 py-2.5 shadow-float animate-fade-up" style={{ animationDelay: '700ms', animationDuration: '.7s' }}>
        <span className="w-8 h-8 rounded-xl text-white flex items-center justify-center" style={{ background: '#0f9d58' }}><QrCode size={15} /></span>
        <div className="leading-tight">
          <div className="text-[12px] font-extrabold text-ink">QR 스캔됨</div>
          <div className="text-[11px] text-ink-3">제1공학관 · 3층 · 2구역</div>
        </div>
      </div>
    </div>
  );
}
