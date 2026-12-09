/**
 * 반납 기준 사진 — 대관팀이 지정 위치마다 미리 찍어 둔 정상 상태 사진.
 * 반납 사진을 AI가 점검할 때 같은 자리 기준 사진과 나란히 비교한다.
 * 저장: localStorage(data URL, 위치당 1장). 클라우드 동기화 대상은 아니다(단말별 설정).
 */
import type { SportsFacilityId } from './types';

const KEY = 'suwon_return_refs';
export type ReturnRefMap = Record<string, string>; // `${facilityId}:${checkpointId}` -> data URL

const refKey = (facilityId: SportsFacilityId, checkpointId: string) => `${facilityId}:${checkpointId}`;

export function loadReturnRefs(): ReturnRefMap {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return v && typeof v === 'object' ? (v as ReturnRefMap) : {};
  } catch { return {}; }
}

function save(map: ReturnRefMap) {
  try { localStorage.setItem(KEY, JSON.stringify(map)); }
  catch (e) { console.warn('[returnRefs] 저장 실패(용량 초과?)', e); throw e; }
}

export function getReturnRef(facilityId: SportsFacilityId, checkpointId: string): string | undefined {
  return loadReturnRefs()[refKey(facilityId, checkpointId)];
}

/** 시설 하나의 기준 사진을 checkpointId -> dataUrl 로 */
export function getFacilityReturnRefs(facilityId: SportsFacilityId): Record<string, string | undefined> {
  const all = loadReturnRefs();
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(all)) {
    const [fid, cid] = k.split(':');
    if (fid === facilityId && cid) out[cid] = v;
  }
  return out;
}

export function setReturnRef(facilityId: SportsFacilityId, checkpointId: string, dataUrl: string): void {
  save({ ...loadReturnRefs(), [refKey(facilityId, checkpointId)]: dataUrl });
}

export function removeReturnRef(facilityId: SportsFacilityId, checkpointId: string): void {
  const next = { ...loadReturnRefs() };
  delete next[refKey(facilityId, checkpointId)];
  save(next);
}
