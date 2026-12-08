import type { IssueReport } from './types';

/**
 * 데모 시드 데이터 — 날짜를 "오늘 기준 N일 전"으로 생성해 히트맵·주간 리포트가 항상 살아 있게 한다.
 * 건물 분포는 의도적으로 치우쳐 있다(제1공학관·학생회관이 핫스팟) → 위험도 히트맵 시연용.
 */
const DAY = 86_400_000;
const at = (daysAgo: number, hour = 10) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
};

type Seed = Omit<IssueReport, 'id' | 'updatedAt' | 'comments'> & { comments?: IssueReport['comments']; updatedAt?: string };

const seeds: Seed[] = [
  // ── 제1공학관 (핫스팟: 전기 + 누수 반복) ──
  {
    title: '3층 복도 천장 누수', category: '수도/위생', department: 'env', buildingId: 'eng1', buildingName: '제1공학관', zone: 'B',
    description: '3층 복도 303호 앞 천장 패널에서 물이 떨어짐. 바닥에 물이 고여 미끄러질 위험이 있음. 위층 화장실 배관 문제로 추정.',
    location: '3층 복도 303호 앞', floor: '3F', priority: 'high', status: '처리중', midStatus: '1차승인', midManagerName: '혁신공과대학 교학조교',
    midApprovedAt: at(2, 14), reportedBy: 'user1', reportedAt: at(3, 9), source: 'ai', duplicateCount: 3,
    aiAnalysis: { title: '3층 복도 천장 누수', description: '천장 패널 변색 및 물방울 낙하 확인. 바닥 물고임으로 전도 위험.', category: '수도/위생', department: 'env', priority: 'high', confidence: 0.91, hazards: ['천장 누수', '바닥 물고임'], model: 'gemini-2.5-flash', analyzedAt: at(3, 9) },
    comments: [{ id: 'c-1', author: '환경관리팀 2구역', role: 'admin', text: '4층 화장실 배관 누수 확인. 배관 교체 작업 진행 중입니다.', createdAt: at(1, 11) }],
  },
  {
    title: '2층 강의실 형광등 깜빡임', category: '전기/전력', department: 'elec', buildingId: 'eng1', buildingName: '제1공학관', zone: 'B',
    description: '201호 강의실 앞쪽 형광등 2개가 계속 깜빡여 수업에 방해됨.', location: '201호', floor: '2F', priority: 'medium', status: '접수됨', midStatus: '1차승인',
    midManagerName: '혁신공과대학 교학조교', midApprovedAt: at(1, 16), reportedBy: 'user2', reportedAt: at(1, 13), source: 'qr',
  },
  {
    title: '1층 로비 콘센트 그을음', category: '전기/전력', department: 'elec', buildingId: 'eng1', buildingName: '제1공학관', zone: 'B',
    description: '로비 휴게 공간 벽면 콘센트 주변이 검게 그을려 있고 탄 냄새가 남. 사용 시 위험할 것 같음.', location: '1층 로비 휴게공간', floor: '1F',
    priority: 'high', status: '접수됨', midStatus: '검토중', reportedBy: 'user3', reportedAt: at(0, 9), source: 'ai',
    aiAnalysis: { title: '1층 로비 콘센트 그을음', description: '콘센트 커버 주변 그을음 자국. 내부 단락 가능성, 사용 중단 필요.', category: '전기/전력', department: 'elec', priority: 'high', confidence: 0.86, hazards: ['콘센트 과열 흔적', '화재 위험'], model: 'gemini-2.5-flash', analyzedAt: at(0, 9) },
  },
  {
    title: '4층 화장실 세면대 배수 막힘', category: '수도/위생', department: 'env', buildingId: 'eng1', buildingName: '제1공학관', zone: 'B',
    description: '남자 화장실 세면대 물이 안 내려감.', location: '4층 남자화장실', floor: '4F', priority: 'low', status: '완료', midStatus: '1차승인',
    midManagerName: '혁신공과대학 교학조교', midApprovedAt: at(20, 10), reportedBy: 'user4', reportedAt: at(21, 15), updatedAt: at(18, 9), resolvedAt: at(18, 9),
    comments: [{ id: 'c-2', author: '환경관리팀 2구역', role: 'admin', text: '배수관 이물질 제거 완료.', createdAt: at(18, 9) }],
  },
  // ── 학생회관 (핫스팟: 안전·파손) ──
  {
    title: '지하 1층 계단 손잡이 흔들림', category: '안전위험', department: 'env', buildingId: 'student', buildingName: '학생회관', zone: 'C',
    description: '식당으로 내려가는 계단 왼쪽 손잡이 고정 볼트가 빠져 크게 흔들림. 점심시간 혼잡 시 위험.', location: '지하1층 식당 계단', floor: 'B1',
    priority: 'high', status: '처리중', midStatus: '1차승인', midManagerName: '공학관 교학조교', midApprovedAt: at(4, 11), reportedBy: 'user2', reportedAt: at(5, 12), source: 'ai', duplicateCount: 2,
    aiAnalysis: { title: '지하 1층 계단 손잡이 흔들림', description: '핸드레일 하단 브래킷 볼트 탈락. 하중 시 이탈 가능.', category: '안전위험', department: 'env', priority: 'high', confidence: 0.88, hazards: ['핸드레일 고정 불량', '낙상 위험'], model: 'gemini-2.5-flash', analyzedAt: at(5, 12) },
    comments: [{ id: 'c-3', author: '환경관리팀 3구역', role: 'admin', text: '임시 고정 완료, 교체 부품 발주했습니다.', createdAt: at(3, 10) }],
  },
  {
    title: '2층 라운지 소파 파손', category: '시설파손', department: 'env', buildingId: 'student', buildingName: '학생회관', zone: 'C',
    description: '라운지 가운데 소파 쿠션이 찢어지고 스프링이 튀어나옴.', location: '2층 라운지', floor: '2F', priority: 'low', status: '접수됨', midStatus: '1차승인',
    midManagerName: '공학관 교학조교', midApprovedAt: at(6, 9), reportedBy: 'user5', reportedAt: at(7, 18),
  },
  {
    title: '1층 자판기 옆 바닥 타일 깨짐', category: '시설파손', department: 'env', buildingId: 'student', buildingName: '학생회관', zone: 'C',
    description: '타일 모서리가 깨져 날카로움.', location: '1층 자판기 앞', floor: '1F', priority: 'medium', status: '접수됨', midStatus: '검토중',
    reportedBy: 'user1', reportedAt: at(2, 8), source: 'qr',
  },
  // ── 중앙도서관 ──
  {
    title: '열람실 에어컨 소음', category: '기타', department: 'env', buildingId: 'library', buildingName: '중앙도서관', zone: 'D',
    description: '4층 열람실 창가 쪽 에어컨에서 덜덜거리는 소음이 계속 남.', location: '4층 제2열람실', floor: '4F', priority: 'low', status: '접수됨', midStatus: '1차승인',
    midManagerName: '도서관·SW 교학조교', midApprovedAt: at(3, 10), reportedBy: 'user3', reportedAt: at(4, 20),
  },
  {
    title: '지하 주차장 입구 조명 꺼짐', category: '전기/전력', department: 'elec', buildingId: 'library', buildingName: '중앙도서관', zone: 'D',
    description: '야간에 주차장 입구가 어두워 보행자 위험.', location: '지하주차장 입구', floor: 'B1', priority: 'medium', status: '완료', midStatus: '1차승인',
    midManagerName: '도서관·SW 교학조교', midApprovedAt: at(9, 9), reportedBy: 'user4', reportedAt: at(10, 21), updatedAt: at(8, 15), resolvedAt: at(8, 15),
    comments: [{ id: 'c-4', author: '전기팀', role: 'admin', text: '안정기 교체 완료.', createdAt: at(8, 15) }],
  },
  // ── ACE교육관 ──
  {
    title: '소화기 압력 게이지 빨간색', category: '안전위험', department: 'fire', buildingId: 'ace', buildingName: 'ACE교육관', zone: 'C',
    description: '3층 복도 소화기 압력 게이지가 빨간 영역을 가리키고 있음. 교체 필요.', location: '3층 복도 동쪽', floor: '3F', priority: 'medium', status: '접수됨', midStatus: '1차승인',
    midManagerName: '공학관 교학조교', midApprovedAt: at(1, 9), reportedBy: 'user5', reportedAt: at(1, 8), source: 'ai',
    aiAnalysis: { title: '소화기 압력 게이지 빨간색', description: '소화기 게이지 바늘이 적색(압력 부족) 구간. 사용 불가 상태로 교체 필요.', category: '안전위험', department: 'fire', priority: 'medium', confidence: 0.93, hazards: ['소화기 압력 부족'], model: 'gemini-2.5-flash', analyzedAt: at(1, 8) },
  },
  // ── 야외 (일반관리팀) ──
  {
    title: '본관 앞 보도블록 들림', category: '시설파손', department: 'general', buildingId: 'main', buildingName: '대학본부', zone: 'F',
    description: '본관 정문 앞 보도블록 여러 장이 들려 있어 발이 걸림.', location: '정문 앞 보도', priority: 'medium', status: '처리중', midStatus: '1차승인',
    midManagerName: '일반관리팀 직접 접수', midApprovedAt: at(6, 9), reportedBy: 'user1', reportedAt: at(6, 9), duplicateCount: 1,
    comments: [{ id: 'c-5', author: '일반관리팀', role: 'admin', text: '보도블록 재시공 일정 조율 중입니다.', createdAt: at(4, 10) }],
  },
  {
    title: '기숙사 뒤 가로등 2개 꺼짐', category: '전기/전력', department: 'general', buildingId: 'dorm', buildingName: '기숙사', zone: 'E',
    description: '기숙사 후문 쪽 산책로 가로등이 꺼져 밤에 매우 어두움.', location: '후문 산책로', priority: 'medium', status: '접수됨', midStatus: '1차승인',
    midManagerName: '일반관리팀 직접 접수', midApprovedAt: at(2, 22), reportedBy: 'user2', reportedAt: at(2, 22),
  },
  // ── 완료 건들 (처리시간 통계용) ──
  {
    title: '경영공학대학 엘리베이터 교체 공사', category: '시설파손', department: 'env', buildingId: 'biz', buildingName: '경영공학대학', zone: 'E',
    description: '노후 엘리베이터 전면 교체 공사 완료.', location: '엘리베이터 전 호기', priority: 'high', status: '완료', midStatus: '1차승인',
    midManagerName: '음악·경영 교학조교', midApprovedAt: at(40, 11), reportedBy: '재학생', reportedAt: at(40, 10), updatedAt: at(12, 15), resolvedAt: at(12, 15),
    comments: [{ id: 'c-6', author: '환경관리팀 5구역', role: 'admin', text: '엘리베이터 교체 공사 완료. 정상 운행 중입니다.', createdAt: at(12, 15) }],
  },
  {
    title: '체육관 샤워실 온수 안 나옴', category: '수도/위생', department: 'env', buildingId: 'gym', buildingName: '체육관', zone: 'A',
    description: '남자 샤워실 전체 온수 불가.', location: '1층 남자 샤워실', floor: '1F', priority: 'medium', status: '완료', midStatus: '1차승인',
    midManagerName: '인문사회융합대학 교학조교', midApprovedAt: at(5, 9), reportedBy: 'user3', reportedAt: at(5, 8), updatedAt: at(3, 17), resolvedAt: at(3, 17),
    comments: [{ id: 'c-7', author: '환경관리팀 1구역', role: 'admin', text: '보일러 점화장치 교체 완료.', createdAt: at(3, 17) }],
  },
  {
    title: '디자인아트대학 복도 낙서', category: '청결/미화', department: 'env', buildingId: 'design', buildingName: '디자인아트대학', zone: 'C',
    description: '2층 복도 벽면 낙서 제거 요청.', location: '2층 복도', floor: '2F', priority: 'low', status: '보류', midStatus: '1차승인',
    midManagerName: '공학관 교학조교', midApprovedAt: at(8, 9), reportedBy: 'user4', reportedAt: at(8, 9),
    comments: [{ id: 'c-8', author: '환경관리팀 3구역', role: 'admin', text: '학과 전시 기간 종료 후 도색 예정입니다.', createdAt: at(7, 9) }],
  },
];

export const MOCK_REPORTS: IssueReport[] = seeds.map((s, i) => ({
  ...s,
  id: `RPT-${String(1001 + i)}`,
  updatedAt: s.updatedAt ?? (s.comments?.length ? s.comments[s.comments.length - 1].createdAt : s.midApprovedAt ?? s.reportedAt),
  comments: s.comments ?? [],
}));
