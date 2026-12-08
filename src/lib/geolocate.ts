/**
 * 브라우저 Geolocation 래퍼 — 권한 상태 확인 + 타임아웃 있는 1회 측위
 * HTTPS(또는 localhost)에서만 동작. 실내는 오차가 크므로 결과는 "추천"으로만 쓴다.
 */
import type { GeoFix } from '../data/types';

export type GeoError = 'unsupported' | 'denied' | 'unavailable' | 'timeout';

export const GEO_ERROR_MESSAGE: Record<GeoError, string> = {
  unsupported: '이 브라우저는 위치 기능을 지원하지 않아요',
  denied: '위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요',
  unavailable: '지금은 위치를 확인할 수 없어요. 건물을 직접 선택해 주세요',
  timeout: '위치 확인이 오래 걸려요. 다시 시도하거나 직접 선택해 주세요',
};

export function geoSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

/** 이미 허용된 상태인지 (허용됐을 때만 자동 측위해서 불필요한 권한 팝업을 피한다) */
export async function geoPermissionGranted(): Promise<boolean> {
  if (!geoSupported()) return false;
  try {
    const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
    if (!perms?.query) return false;
    const st = await perms.query({ name: 'geolocation' as PermissionName });
    return st.state === 'granted';
  } catch {
    return false;
  }
}

export function locate(timeoutMs = 10000): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (!geoSupported()) { reject('unsupported' satisfies GeoError); return; }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
        at: new Date(pos.timestamp || Date.now()).toISOString(),
      }),
      err => {
        const code: GeoError = err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable';
        reject(code);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    );
  });
}

export function geoErrorMessage(e: unknown): string {
  return GEO_ERROR_MESSAGE[(typeof e === 'string' && e in GEO_ERROR_MESSAGE ? e : 'unavailable') as GeoError];
}
