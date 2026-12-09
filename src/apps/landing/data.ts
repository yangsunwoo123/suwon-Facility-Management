import type { LucideIcon } from 'lucide-react';
import {
  BellRing, Camera, ClipboardCheck, Copy, Flame, QrCode, Smartphone, Wrench,
} from 'lucide-react';

export const ROLE_COLORS = { user: '#1a56db', mid: '#7c3aed', admin: '#0f9d58', dev: '#0f172a' } as const;

export interface Feature {
  id: string;
  icon: LucideIcon;
  color: string;
  title: string;
  benefit: string;
  how: string;
  /** 옆에 보여 줄 실제 캠퍼스 사진(public/photos)과 대체 텍스트 */
  photo?: string;
  photoAlt?: string;
}

export const FEATURES: Feature[] = [
  {
    id: 'ai-photo', icon: Camera, color: '#6d28d9', photo: '/photos/curb-broken.webp', photoAlt: '화단 경계석이 부서져 흙이 쏟아진 캠퍼스 인도 사진',
    title: 'AI 사진 신고',
    benefit: '사진 1장이면 신고서가 완성됩니다.',
    how: 'Gemini가 제목·설명·분류·담당부서·긴급도를 자동으로 작성하고 신뢰도를 함께 표시합니다.',
  },
  {
    id: 'dedupe', icon: Copy, color: '#2563eb', photo: '/photos/lab-door-broken.webp', photoAlt: '손잡이가 떨어지고 유리벽이 깨진 학생회실 출입문 사진',
    title: '중복 신고 감지',
    benefit: '같은 고장을 두 번 접수하지 않습니다.',
    how: '접수 전 같은 건물의 비슷한 신고를 찾아 "저도 겪었어요" 한 번으로 합쳐 줍니다.',
  },
  {
    id: 'qr', icon: QrCode, color: '#0f9d58', photo: '/photos/tactile-broken.webp', photoAlt: '점자블록이 깨져 조각이 흩어진 정문 인도 사진',
    title: 'QR·GPS 위치 입력',
    benefit: '건물을 찾아 고르지 않아도 됩니다.',
    how: 'QR 스티커를 찍으면 건물·층·위치가 바로 채워지고, 스티커가 없는 곳에서는 GPS로 가장 가까운 건물을 추천합니다.',
  },
  {
    id: 'realtime', icon: BellRing, color: '#d97706', photo: '/photos/elevator-broken.webp', photoAlt: '층 표시기가 깨지고 호출 버튼 판이 떨어진 엘리베이터 사진',
    title: '실시간 처리 알림',
    benefit: '내 신고가 어디까지 왔는지 바로 압니다.',
    how: '모든 기기가 같은 화면을 실시간으로 보고, 처리 상태가 바뀌면 앱 알림으로 받습니다.',
  },
  {
    id: 'risk', icon: Flame, color: '#dc2626', photo: '/photos/hall-broken.webp', photoAlt: '화단 경계석이 부서지고 아스팔트가 꺼진 캠퍼스 도로 사진',
    title: '위험도 히트맵과 주간 예방정비 리포트',
    benefit: '고장이 나기 전에 점검할 곳을 알려 줍니다.',
    how: '건물별 위험도 점수를 지도에 칠하고, 다음 주 점검 권고를 AI가 리포트로 정리합니다.',
  },
];

/** 랜딩 예시 사진 — 2025-11 캠퍼스에서 직접 찍은 사진에 Gemini로 파손 상황을 합성한 예시(public/photos, 1200px webp). cap은 대체 텍스트에만 쓴다(사진 아래 캡션 없음) */
export const CAMPUS_PHOTOS: { src: string; cap: string }[] = [
  { src: '/photos/gate-pothole.webp', cap: '정문 앞 도로 포트홀' },
  { src: '/photos/entrance-broken.webp', cap: '경영공학대학 출입문 유리 파손' },
  { src: '/photos/ginkgo-broken.webp', cap: '은행나무길 디딤돌·석축 파손' },
  { src: '/photos/pond-broken.webp', cap: '연못 정원 석축 붕괴' },
  { src: '/photos/slope-crack.webp', cap: '언덕길 도로 균열' },
  { src: '/photos/maple-broken.webp', cap: '잔디광장 단풍나무 가지 부러짐' },
  { src: '/photos/elevator-broken.webp', cap: '엘리베이터 버튼 판·층 표시기 고장' },
  { src: '/photos/restroom-leak.webp', cap: '화장실 앞 복도 누수' },
];

export interface Step {
  n: number;
  who: string;
  title: string;
  desc: string;
  color: string;
  icon: LucideIcon;
}

export const STEPS: Step[] = [
  { n: 1, who: '학생·교직원', title: '신고', desc: '사진 또는 QR 스티커로 접수합니다. AI가 분류와 담당부서를 정합니다.', color: ROLE_COLORS.user, icon: Smartphone },
  { n: 2, who: '중간관리자', title: '1차 승인', desc: '학과·건물 담당자가 검토하고, 공문·시설보수신청서를 자동 생성합니다.', color: ROLE_COLORS.mid, icon: ClipboardCheck },
  { n: 3, who: '관리자', title: '처리', desc: '환경관리팀 6개 구역과 전기팀, 소방팀, 일반관리팀이 처리하고 완료 알림을 보냅니다.', color: ROLE_COLORS.admin, icon: Wrench },
];

export interface RoleCard {
  path: string;
  key: 'user' | 'mid' | 'admin';
  title: string;
  desc: string;
  chips: string[];
  color: string;
}

export const ROLES: RoleCard[] = [
  {
    path: '/user', key: 'user', title: '학생·교직원',
    desc: '시설 이상 신고와 체육시설 대관을 한 곳에서.',
    chips: ['AI 사진 신고', 'QR·GPS 위치', '체육시설 대관'],
    color: ROLE_COLORS.user,
  },
  {
    path: '/midadmin', key: 'mid', title: '중간관리자',
    desc: '담당 구역 신고를 1차 검토하고 관리팀에 전달.',
    chips: ['1차 승인과 반려', 'AI 공문 초안', '시설보수신청서'],
    color: ROLE_COLORS.mid,
  },
  {
    path: '/admin', key: 'admin', title: '관리자',
    desc: '구역·부서별 신고 처리와 대관 승인.',
    chips: ['위험도 히트맵', 'AI 주간 리포트', '대관 승인'],
    color: ROLE_COLORS.admin,
  },
];

export interface AccountRow { id: string; pw: string; note: string }
export interface AccountGroup { key: 'user' | 'mid' | 'admin' | 'dev' | 'sports'; name: string; path: string; color: string; rows: AccountRow[] }

export const ACCOUNT_GROUPS: AccountGroup[] = [
  {
    key: 'user', name: '학생·교직원', path: '/user', color: ROLE_COLORS.user,
    rows: [1, 2, 3, 4, 5].map(n => ({ id: `user${n}`, pw: '1234', note: `사용자 ${n}` })),
  },
  {
    key: 'mid', name: '중간관리자', path: '/midadmin', color: ROLE_COLORS.mid,
    rows: [1, 2, 3, 4, 5, 6].map(n => ({ id: `mid_${n}`, pw: '1234', note: `${n}구역 중간관리자` })),
  },
  {
    key: 'admin', name: '관리자', path: '/admin', color: ROLE_COLORS.admin,
    rows: [
      { id: 'admin', pw: '1234 또는 admin', note: '통합 관리자 (전체 구역)' },
      ...[1, 2, 3, 4, 5, 6].map(n => ({ id: `mgr_${n}`, pw: '1234 또는 admin', note: `환경관리팀 ${n}구역` })),
      { id: 'elec_mgr', pw: '1234 또는 admin', note: '전기팀' },
      { id: 'fire_mgr', pw: '1234 또는 admin', note: '소방팀' },
      { id: 'general_mgr', pw: '1234 또는 admin', note: '일반관리팀' },
      { id: 'rental', pw: '1234 또는 admin', note: '시설 대관팀' },
    ],
  },
  {
    key: 'dev', name: '시스템 콘솔', path: '/dev', color: ROLE_COLORS.dev,
    rows: [
      { id: 'dev', pw: '1234', note: '시스템 콘솔' },
      { id: 'developer', pw: '1234', note: '시스템 콘솔 (별칭)' },
    ],
  },
  {
    key: 'sports', name: '체육시설 대관 참가자 학번', path: '/user', color: '#d97706',
    rows: [1, 2, 3, 4, 5].map(n => ({ id: `sw202400${n}`, pw: '—', note: '참가자 명단에 입력하는 학번' })),
  },
];
