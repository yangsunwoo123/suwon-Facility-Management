import type { IssueReport } from '../../data/types';

export const MID_COLOR = '#7c3aed';
export type MidTab = '검토중' | '1차승인' | '반려';

/** 1차 검토 대기 — midStatus 미설정도 검토중으로 취급 (1학기 로직) */
export function isPendingMid(r: IssueReport): boolean {
  return r.midStatus === '검토중' || !r.midStatus;
}
