import type { CSSProperties } from 'react';
import { Bell, Camera, ChevronLeft, CloudCheck, Copy, MapPin, QrCode, TriangleAlert } from 'lucide-react';
import { AiBadge, Badge, PriorityBadge } from '../../components/ui';

/**
 * 폰 목업 — 실제 캠퍼스 사진(정문→경상대 사거리 인도, 2025-11 촬영) 위에
 * AI가 찾은 파손 부위를 표시하고 신고서가 자동으로 채워지는 장면.
 */
export default function PhoneMock() {
  return (
    <div className="relative mx-auto w-full max-w-[390px]">
      {/* 프레임 */}
      <div className="relative rounded-[44px] bg-ink p-[10px] shadow-float ring-1 ring-white/20">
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
              <QrCode size={11} />경영공학대학 앞 인도
            </span>
          </div>

          <div className="px-3 pb-4 space-y-2.5">
            {/* 실제 사진 + AI 탐지 박스 + 스캔 라인 */}
            <div className="relative aspect-[2.1/1] rounded-2xl overflow-hidden border border-line bg-surface-3">
              <img src="/photos/mock-curb.webp" alt="화단 경계석이 부서져 흙이 쏟아진 캠퍼스 인도 사진"
                width={1260} height={600} decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                            {/* 탐지 박스 — 사진 오른쪽 아래 깨진 경계석 */}
              <div className="absolute left-[8%] top-[46%] w-[74%] h-[50%] rounded-md border-2 border-ai-to shadow-[0_0_0_2px_rgba(255,255,255,.35)]">
                <span aria-hidden className="absolute -left-[2px] -top-[2px] w-3 h-3 border-l-[3px] border-t-[3px] border-white rounded-tl" />
                <span aria-hidden className="absolute -right-[2px] -bottom-[2px] w-3 h-3 border-r-[3px] border-b-[3px] border-white rounded-br" />
                <span className="absolute -top-3 left-0 whitespace-nowrap text-[9.5px] font-extrabold text-white bg-ai-to rounded-full px-1.5 py-[1px] shadow-card">경계석 파손 94%</span>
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
                <span className="text-ink-3">신뢰도</span><span className="ai-text">94%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                <div className="h-full w-[94%] rounded-full ai-gradient" />
              </div>

              <dl className="mt-3 space-y-2 text-[12.5px]">
                <div className="flex gap-2"><dt className="w-11 shrink-0 text-ink-4 font-bold">제목</dt><dd className="font-bold text-ink">경영공학대학 앞 인도 화단 경계석 파손</dd></div>
                <div className="flex gap-2 items-center"><dt className="w-11 shrink-0 text-ink-4 font-bold">분류</dt>
                  <dd className="flex gap-1.5 flex-wrap">
                    <Badge color="#dc2626" bg="#fee2e2" icon={<TriangleAlert size={11} />}>시설파손</Badge>
                    <Badge color="#16a34a" bg="#dcfce7" icon={<MapPin size={11} />}>일반관리팀</Badge>
                  </dd>
                </div>
                <div className="flex gap-2 items-center"><dt className="w-11 shrink-0 text-ink-4 font-bold">긴급도</dt><dd><PriorityBadge priority="medium" /></dd></div>
              </dl>
            </div>

            {/* 중복 감지 */}
            <div className="flex items-center gap-2.5 bg-ai-soft border border-[#e4ddff] rounded-2xl px-3 py-2.5">
              <span className="w-8 h-8 rounded-xl ai-gradient text-white flex items-center justify-center shrink-0"><Copy size={15} /></span>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-extrabold text-ai-ink">비슷한 신고 1건 발견</div>
                <div className="text-[11px] text-ink-3 truncate">그제, 같은 구역에서 "보도 경계석 깨짐"</div>
              </div>
              <span className="text-[11px] font-extrabold text-ai-ink whitespace-nowrap">저도 겪었어요</span>
            </div>

            <div className="h-11 rounded-2xl ai-gradient text-white text-[14px] font-extrabold flex items-center justify-center ">
              신고 접수
            </div>
          </div>
        </div>
      </div>

      {/* 플로팅 카드 (데스크톱) */}
      <div className="hidden md:flex absolute -left-16 top-[26%] items-center gap-2.5 bg-white border border-line text-ink rounded-2xl px-3.5 py-2.5 shadow-float enter" style={{ '--i': 7 } as CSSProperties}>
        <span className="w-8 h-8 rounded-xl text-white flex items-center justify-center" style={{ background: '#16a34a' }}><Bell size={15} /></span>
        <div className="leading-tight">
          <div className="text-[12px] font-extrabold">처리 완료</div>
          <div className="text-[11px] text-ink-3">일반관리팀, 방금</div>
        </div>
      </div>
      <div className="hidden md:flex absolute -right-12 bottom-[22%] items-center gap-2.5 bg-white border border-line rounded-2xl px-3.5 py-2.5 shadow-float enter" style={{ '--i': 9 } as CSSProperties}>
        <span className="w-8 h-8 rounded-xl text-white flex items-center justify-center" style={{ background: '#003670' }}><QrCode size={15} /></span>
        <div className="leading-tight">
          <div className="text-[12px] font-extrabold text-ink">QR 스캔됨</div>
          <div className="text-[11px] text-ink-3">경영공학대학, 5구역</div>
        </div>
      </div>
    </div>
  );
}
