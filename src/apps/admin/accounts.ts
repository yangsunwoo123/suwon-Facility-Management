import type { DepartmentId, IssueReport, ZoneId } from '../../data/types';
import type { DemoAccount } from '../../components/PortalLogin';

export type AdminType = 'maintenance' | 'rental' | 'elec' | 'fire' | 'general';

/** 로그인 후 확정되는 관리자 세션 정보 — 신고 범위(scope) 계산의 단일 근거 */
export interface AdminSession {
  type: AdminType;
  isSuper: boolean;
  zone: ZoneId;
  name: string;
}

export const ADMIN_COLOR = '#0f9d58';

// 환경관리팀 6개 구역 계정
export const ADMIN_ACCOUNTS: { id: string; zone: ZoneId; name: string }[] = [
  { id: 'mgr_1', zone: 'A', name: '환경관리팀 1구역' },
  { id: 'mgr_2', zone: 'B', name: '환경관리팀 2구역' },
  { id: 'mgr_3', zone: 'C', name: '환경관리팀 3구역' },
  { id: 'mgr_4', zone: 'D', name: '환경관리팀 4구역' },
  { id: 'mgr_5', zone: 'E', name: '환경관리팀 5구역' },
  { id: 'mgr_6', zone: 'F', name: '환경관리팀 6구역' },
];

// 전기·소방·일반관리팀 계정
export const DEPT_ACCOUNTS: { id: string; dept: DepartmentId; type: AdminType; name: string }[] = [
  { id: 'elec_mgr',    dept: 'elec',    type: 'elec',    name: '전기팀' },
  { id: 'fire_mgr',    dept: 'fire',    type: 'fire',    name: '소방팀' },
  { id: 'general_mgr', dept: 'general', type: 'general', name: '일반관리팀' },
];

export const ADMIN_DEMO_ACCOUNTS: DemoAccount[] = [
  { id: 'admin',       pw: '1234', label: '통합 관리자 (환경관리팀)' },
  { id: 'mgr_1',       pw: '1234', label: '환경관리팀 1구역' },
  { id: 'elec_mgr',    pw: '1234', label: '전기팀' },
  { id: 'fire_mgr',    pw: '1234', label: '소방팀' },
  { id: 'general_mgr', pw: '1234', label: '일반관리팀' },
  { id: 'rental',      pw: '1234', label: '시설 대관팀' },
];

const isPassedMid = (r: IssueReport) => r.midStatus === '1차승인' || !r.midStatus;

/** 계정 유형별 신고 범위 — 1학기 로직 그대로 */
export function scopeReports(all: IssueReport[], s: AdminSession): IssueReport[] {
  if (s.isSuper) return all.filter(isPassedMid);
  if (s.type === 'elec' || s.type === 'fire' || s.type === 'general') {
    return all.filter(r => r.department === (s.type as DepartmentId) && isPassedMid(r));
  }
  return all.filter(r => r.zone === s.zone && r.department === 'env' && isPassedMid(r));
}

export function scopeLabel(s: AdminSession): string {
  if (s.isSuper) return '전체 구역';
  if (s.type === 'elec') return '전기팀';
  if (s.type === 'fire') return '소방팀';
  if (s.type === 'general') return '일반관리팀';
  return `${s.zone}구역`;
}

/** 구역 관리자(환경관리팀 n구역)인지 — 히트맵에서 내 구역을 강조할 때 사용 */
export function isZoneManager(s: AdminSession): boolean {
  return s.type === 'maintenance' && !s.isSuper;
}
