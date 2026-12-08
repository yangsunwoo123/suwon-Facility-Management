import { Check, Droplets, Flame, Plug, Sparkles, TriangleAlert } from 'lucide-react';
import { Badge, PriorityBadge, StatusBadge } from '../../components/ui';

/**
 * 관리자 앱 처리 화면 목업 — 신고 목록 옆에 선택한 건의 상세가 열린 한 창.
 * 내용은 mockData 시드(제1공학관 2구역)에서 가져온 것만 쓴다.
 */
const LIST = [
  { title: '3층 복도 천장 누수', building: '제1공학관', status: '처리중', icon: Droplets, color: '#2563eb', active: true },
  { title: '1층 로비 콘센트 그을음', building: '제1공학관', status: '접수됨', icon: Plug, color: '#d97706', active: false },
  { title: '지하 1층 계단 손잡이 흔들림', building: '학생회관', status: '접수됨', icon: TriangleAlert, color: '#dc2626', active: false },
  { title: '2층 강의실 형광등 깜빡임', building: '제1공학관', status: '완료', icon: Flame, color: '#16a34a', active: false },
] as const;

const TRACK = [
  { label: '접수', done: true, when: '12. 5.' },
  { label: '1차 승인', done: true, when: '12. 5.' },
  { label: '처리중', done: false, now: true },
  { label: '완료', done: false },
];

export default function AdminMock() {
  return (
    <div className="rounded-[20px] border border-line bg-white overflow-hidden text-ink">
      {/* 창 머리 */}
      <div className="h-11 px-4 flex items-center gap-3 border-b border-line bg-surface-2">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#0f9d58' }} />
        <span className="text-[13px] font-bold">관리자 앱</span>
        <span className="text-[12.5px] text-ink-3">환경관리팀 2구역</span>
        <span className="ml-auto inline-flex items-center gap-1 text-[12px] font-bold text-ok"><Check size={13} />실시간 연결</span>
      </div>

      <div className="grid md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        {/* 목록 */}
        <ul className="border-b md:border-b-0 md:border-r border-line divide-y divide-line">
          {LIST.map(r => (
            <li key={r.title} className={`flex items-center gap-3 px-4 py-3 ${r.active ? 'bg-surface-2' : ''}`}>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: r.color }}>
                <r.icon size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold truncate">{r.title}</span>
                <span className="block text-[12px] text-ink-3">{r.building}</span>
              </span>
              <StatusBadge status={r.status} size="xs" />
            </li>
          ))}
        </ul>

        {/* 상세 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12.5px] text-ink-3">제1공학관 3층 복도</p>
              <h3 className="mt-0.5 text-[17px] font-bold leading-snug">3층 복도 천장 누수</h3>
            </div>
            <PriorityBadge priority="high" />
          </div>

          <div className="mt-4 rounded-2xl border border-line p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-white ai-gradient rounded-full px-2 py-[3px]"><Sparkles size={11} />AI 분석</span>
              <span className="text-[12px] font-bold ai-text">신뢰도 91%</span>
            </div>
            <p className="mt-2.5 text-[13px] text-ink-2 leading-relaxed">천장 패널 변색 및 물방울 낙하 확인. 바닥 물고임으로 전도 위험.</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge color="#2563eb" bg="#dbeafe">수도/위생</Badge>
              <Badge color="#1a56db" bg="#e3ecfb">환경관리팀</Badge>
              <Badge color="#dc2626" bg="#fee2e2">바닥 물고임</Badge>
            </div>
          </div>

          {/* 진행 단계 */}
          <ol className="mt-5 flex items-start">
            {TRACK.map((t, i) => (
              <li key={t.label} className="flex-1 flex flex-col items-center relative">
                {i > 0 && <span className="absolute top-[11px] right-1/2 w-full h-[2px]" style={{ background: t.done ? '#0f9d58' : '#e6eaf2' }} />}
                <span className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white"
                  style={{ background: t.done ? '#0f9d58' : '#fff', border: t.done ? 'none' : `2px solid ${t.now ? '#0f9d58' : '#cbd5e1'}` }}>
                  {t.done && <Check size={13} color="#fff" strokeWidth={3} />}
                </span>
                <span className="mt-1.5 text-[11px] font-bold" style={{ color: t.done || t.now ? '#0f172a' : '#94a3b8' }}>{t.label}</span>
                {t.when && <span className="text-[10px] text-ink-4">{t.when}</span>}
              </li>
            ))}
          </ol>

          <div className="mt-5 flex gap-2">
            <span className="flex-1 h-11 rounded-full bg-surface-3 text-ink text-[13.5px] font-bold flex items-center justify-center">보류</span>
            <span className="flex-[1.6] h-11 rounded-full text-white text-[13.5px] font-bold flex items-center justify-center" style={{ background: '#0f9d58' }}>처리 완료로 바꾸기</span>
          </div>
        </div>
      </div>
    </div>
  );
}
