import type { SportsApplication, SportsFacilityId } from './types';

export const SPORTS_FACILITIES = [
  { id: 'futsal-main' as const, name: '풋살장(대운동장)', emoji: '⚽', color: '#1a56db', bg: '#eff6ff' },
  { id: 'futsal-law'  as const, name: '풋살장(법정대)',   emoji: '🏟️', color: '#0891b2', bg: '#f0f9ff' },
  { id: 'tennis'      as const, name: '테니스장',         emoji: '🎾', color: '#0f9d58', bg: '#f0fdf4' },
];

/** 반납 사진 지정 위치. 파노라마 대신 같은 자리에서 찍은 사진을 기준 사진과 비교한다 */
export interface ReturnCheckpoint { id: string; label: string; hint: string }

const FUTSAL_CHECKPOINTS: ReturnCheckpoint[] = [
  { id: 'goal-left',  label: '골대 (왼쪽)',  hint: '골대 정면 3m 앞에서 골대와 네트 전체가 보이게' },
  { id: 'goal-right', label: '골대 (오른쪽)', hint: '반대편 골대도 같은 거리에서' },
  { id: 'center',     label: '중앙',        hint: '센터서클에서 코트 전체가 보이게 가로로' },
  { id: 'bench',      label: '벤치·출입구',  hint: '벤치와 출입문, 쓰레기통이 함께 보이게' },
];
const TENNIS_CHECKPOINTS: ReturnCheckpoint[] = [
  { id: 'net-left',  label: '네트 (왼쪽)',  hint: '네트 기둥과 코트 반쪽이 보이게' },
  { id: 'net-right', label: '네트 (오른쪽)', hint: '반대편 네트 기둥에서' },
  { id: 'baseline',  label: '베이스라인',    hint: '베이스라인 뒤에서 코트 전체가 보이게' },
  { id: 'bench',     label: '벤치·출입구',  hint: '벤치와 출입문, 쓰레기통이 함께 보이게' },
];
export const RETURN_CHECKPOINTS: Record<SportsFacilityId, ReturnCheckpoint[]> = {
  'futsal-main': FUTSAL_CHECKPOINTS,
  'futsal-law':  FUTSAL_CHECKPOINTS,
  'tennis':      TENNIS_CHECKPOINTS,
};

export const FACILITY_MIN_PARTICIPANTS: Record<string, number> = {
  'futsal-main': 6,
  'futsal-law':  6,
  'tennis':      2,
};

export const VALID_USER_IDS = new Set([
  'sw2024001', 'sw2024002', 'sw2024003', 'sw2024004', 'sw2024005',
]);


/** 시드는 발표일과 무관하게 캘린더·대기 목록이 채워지도록 오늘 기준 상대 날짜로 만든다 */
const DAY = 86_400_000;
const ymd = (offsetDays: number) => {
  const d = new Date(Date.now() + offsetDays * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const iso = (offsetDays: number, hour: number) => {
  const d = new Date(Date.now() + offsetDays * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const MOCK_SPORTS_APPLICATIONS: SportsApplication[] = [
  {
    id: 'SA-001',
    facilityId: 'futsal-main',
    facilityName: '풋살장(대운동장)',
    applicationDate: ymd(-6),
    applicantId: 'sw2024001',
    applicantName: '양선우',
    applicantPhone: '010-1234-5678',
    teamName: '소프트웨어학과 풋살팀',
    rentalDate: ymd(0),
    rentalStartTime: '14:00',
    rentalEndTime: '16:00',
    eventName: '소프트웨어학과 풋살 대회',
    reason: '학과 체육 행사',
    department: '소프트웨어학과',
    participantCount: 20,
    participantNotes: '팀당 10명, 2팀 경기',
    status: '승인',
    appliedAt: iso(-6, 10),
    updatedAt: iso(-5, 9),
  },
  {
    id: 'SA-002',
    facilityId: 'tennis',
    facilityName: '테니스장',
    applicationDate: ymd(-1),
    applicantId: 'sw2024002',
    applicantName: '김철수',
    applicantPhone: '010-9876-5432',
    teamName: '수원대 테니스 동아리',
    rentalDate: ymd(2),
    rentalStartTime: '10:00',
    rentalEndTime: '12:00',
    eventName: '테니스 동아리 정기 연습',
    reason: '동아리 활동',
    department: '경영학과',
    participantCount: 8,
    participantNotes: '라켓 개인 지참',
    status: '대기',
    appliedAt: iso(-1, 14),
    updatedAt: iso(-1, 14),
  },
  {
    id: 'SA-003',
    facilityId: 'futsal-law',
    facilityName: '풋살장(법정대)',
    applicationDate: ymd(-9),
    applicantId: 'sw2024003',
    applicantName: '이지영',
    applicantPhone: '010-5555-7777',
    teamName: '법학과 축구부',
    rentalDate: ymd(-3),
    rentalStartTime: '16:00',
    rentalEndTime: '18:00',
    eventName: '법학과 친선 경기',
    reason: '학과 친목 행사',
    department: '법학과',
    participantCount: 14,
    participantNotes: '조끼 색 구분 필요',
    status: '반납대기',
    returnRequestedAt: iso(-3, 18),
    appliedAt: iso(-9, 11),
    updatedAt: iso(-8, 9),
  },
  {
    id: 'SA-004',
    facilityId: 'futsal-main',
    facilityName: '풋살장(대운동장)',
    applicationDate: ymd(0),
    applicantId: 'sw2024004',
    applicantName: '박민준',
    applicantPhone: '010-3333-2222',
    teamName: '수원대학교 총학생회',
    rentalDate: ymd(4),
    rentalStartTime: '09:00',
    rentalEndTime: '11:00',
    eventName: '총학생회 체육 행사',
    reason: '전교 체육대회 예선',
    department: '총학생회',
    participantCount: 30,
    participantNotes: '안전 요원 1명 배치 예정',
    status: '대기',
    appliedAt: iso(0, 9),
    updatedAt: iso(0, 9),
  },
  {
    id: 'SA-005',
    facilityId: 'tennis',
    facilityName: '테니스장',
    applicationDate: ymd(-2),
    applicantId: 'sw2024005',
    applicantName: '최수빈',
    applicantPhone: '010-7777-8888',
    teamName: '테니스 입문 동아리',
    rentalDate: ymd(8),
    rentalStartTime: '13:00',
    rentalEndTime: '15:00',
    eventName: '테니스 입문 강습',
    reason: '신입생 동아리 체험',
    department: '체육교육학과',
    participantCount: 12,
    participantNotes: '초급자 위주, 라켓 대여 예정',
    status: '승인',
    appliedAt: iso(-2, 13),
    updatedAt: iso(-1, 10),
  },
];
