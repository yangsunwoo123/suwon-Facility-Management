export type IssueStatus = '접수됨' | '처리중' | '완료' | '보류';
export type IssueCategory = '시설파손' | '전기/전력' | '수도/위생' | '청결/미화' | '안전위험' | '기타';
export type ZoneId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
// 신고 담당 부서: env=환경관리팀(구역별), elec=전기팀, fire=소방팀, general=일반관리팀
export type DepartmentId = 'env' | 'elec' | 'fire' | 'general';
// 중간관리자(학과장/조교) 1차 승인 상태
export type MidApprovalStatus = '검토중' | '1차승인' | '반려';
export type Priority = 'low' | 'medium' | 'high';
// 신고 생성 경로: 직접 입력 / AI 사진 분석 / QR 스티커 스캔
export type ReportSource = 'manual' | 'ai' | 'qr';

/** 신고 시점의 GPS 측위 결과 (건물 자동 추천에 사용, accuracy=m 단위 오차 반경) */
export interface GeoFix {
  lat: number;
  lng: number;
  accuracy: number;
  at: string;
}

export interface Building {
  id: string;
  name: string;
  nameEn: string;
  zone: ZoneId;
  x: number; // map position %
  y: number;
}

export interface Zone {
  id: ZoneId;
  name: string;
  color: string;
  buildings: string[];
  adminName: string;
}

/** Gemini 멀티모달 분석 결과 (사진 1장 → 신고서 자동 작성) */
export interface AiAnalysis {
  title: string;
  description: string;
  category: IssueCategory;
  department: DepartmentId;
  priority: Priority;
  /** 0~1. 0.6 미만이면 UI에서 "확인 필요" 표시 */
  confidence: number;
  /** 사진에서 감지된 위험 요소 (예: "노출 전선", "바닥 균열") */
  hazards: string[];
  /** 분석에 사용한 모델 ID. 'offline-heuristic'이면 AI 미연결 상태의 규칙 기반 추정 */
  model: string;
  analyzedAt: string;
}

export interface IssueReport {
  id: string;
  title: string;
  category: IssueCategory;
  description: string;
  buildingId: string;
  buildingName: string;
  zone: ZoneId;
  department: DepartmentId;
  status: IssueStatus;
  midStatus?: MidApprovalStatus;
  midManagerName?: string;
  midManagerNote?: string;
  midApprovedAt?: string;
  reportedBy: string;
  reportedAt: string;
  updatedAt: string;
  imageUrl?: string;
  location?: string;
  /** QR 스티커에 인쇄된 층 정보 */
  floor?: string;
  priority: Priority;
  comments: IssueComment[];
  // ── 2학기 확장 필드 ──
  source?: ReportSource;
  aiAnalysis?: AiAnalysis;
  /** 중복 감지로 합쳐진 원본 신고 ID */
  duplicateOf?: string;
  /** "저도 겪었어요" 누적 수 (중복 신고가 합쳐질 때마다 +1) */
  duplicateCount?: number;
  /** 처리 완료 시각 (평균 처리시간 계산용) */
  resolvedAt?: string;
  /** GPS로 건물을 추천받아 접수한 경우의 측위 결과 */
  geo?: GeoFix;
}

export interface IssueComment {
  id: string;
  author: string;
  role: 'user' | 'admin' | 'developer';
  text: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  author: string;
  authorRole: 'admin' | 'dev';
  postedAt: string;
}

// ── 예방정비 (위험도 히트맵 + AI 주간 리포트) ─────────────────────────
export type RiskLevel = 'low' | 'mid' | 'high' | 'critical';

export interface BuildingRisk {
  buildingId: string;
  buildingName: string;
  zone: ZoneId;
  /** 0~100 */
  score: number;
  level: RiskLevel;
  openCount: number;
  highCount: number;
  /** 미해결 신고의 평균 경과일 */
  avgAgeDays: number;
  /** 최근 90일 반복 발생(완료 포함) 건수 */
  recurrence: number;
  categories: Partial<Record<IssueCategory, number>>;
  reasons: string[];
}

export interface MaintenanceReport {
  id: string;
  weekStart: string; // YYYY-MM-DD
  weekEnd: string;
  generatedAt: string;
  generatedBy: string;
  model: string;
  summary: string;
  recommendations: string[];
  hotspots: BuildingRisk[];
  stats: {
    newCount: number;
    resolvedCount: number;
    openCount: number;
    highOpenCount: number;
    avgResolutionHours: number | null;
    byCategory: Partial<Record<IssueCategory, number>>;
    byDepartment: Partial<Record<DepartmentId, number>>;
  };
}

// ── Sports Facility Rental ───────────────────────────────────────
export type SportsFacilityId = 'futsal-main' | 'futsal-law' | 'tennis';
export type SportsAppStatus = '대기' | '승인' | '반려' | '반납대기' | '반납완료';

export interface SportsApplication {
  id: string;
  facilityId: SportsFacilityId;
  facilityName: string;
  applicationDate: string;   // 신청일자 YYYY-MM-DD
  applicantId: string;
  applicantName: string;
  applicantPhone: string;    // XXX-XXXX-XXXX
  teamName: string;          // 단체명
  rentalDate: string;        // 대관신청일 YYYY-MM-DD
  rentalStartTime: string;   // HH:MM
  rentalEndTime: string;     // HH:MM
  eventName: string;
  reason: string;
  department: string;
  participantCount: number;
  participantNotes: string;
  status: SportsAppStatus;
  appliedAt: string;
  updatedAt: string;
  signatureDataUrl?: string;
  /** 반납 사진 대표 1장(구버전 호환). 새 흐름에서는 returnPhotos[0].url 과 같다 */
  returnPhotoUrl?: string;
  returnRequestedAt?: string;
  participantIds?: string[];
  /** 참가자 학번·이름 (최소 인원만큼 직접 입력) */
  participants?: { studentNo: string; name: string }[];
  /** 지정 위치 반납 사진(위치마다 1장) */
  returnPhotos?: ReturnPhoto[];
  /** 반납 AI 점검 결과: 통과(자동 반납 완료) / 미통과(대관팀 확인) / AI 미연결(대관팀 확인) */
  returnReview?: ReturnReview;
  returnReviewedAt?: string;
  /** AI 통과로 대관팀 확인 없이 반납 완료된 건 */
  returnAutoApproved?: boolean;
}

export type ReturnReview = 'ai-passed' | 'ai-failed' | 'ai-unavailable';

/** 반납 사진 1장의 AI 판정(저장용 요약) */
export interface ReturnPhotoVerdict {
  ok: boolean;
  cleanliness: number;
  damage: boolean;
  issues: string[];
  summary: string;
  suggestedPenalty: PenaltyReason | null;
  confidence: number;
  isFacilityPhoto: boolean;
  /** 기준 사진과 같은 위치에서 찍은 것으로 보이는가(기준 사진이 없으면 true) */
  matchesReference: boolean;
  model: string;
}

export interface ReturnPhoto {
  checkpointId: string;
  label: string;
  url: string;
  takenAt: string;
  /** 촬영 시 측위. 거부·실패면 null */
  geo: (GeoFix & { onCampus: boolean }) | null;
  verdict?: ReturnPhotoVerdict;
}

// ── Penalty & Suspension ──────────────────────────────────────────
export type PenaltyReason = '예약 후 미이용' | '시설 훼손' | '시설 불결 사용' | '규정 위반' | '기타';

export interface Penalty {
  id: string;
  userId: string;
  reason: PenaltyReason;
  detail: string;
  applicationId: string;
  facilityName: string;
  rentalDate: string;
  issuedBy: string;
  issuedAt: string;
}
