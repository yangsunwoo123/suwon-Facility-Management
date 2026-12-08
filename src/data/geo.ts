/**
 * 건물 위·경도 좌표표 + 거리 계산 — GPS 건물 자동 추천용
 * 좌표 출처: OpenStreetMap 건물 폴리곤 중심(2026-11 조회). approx=true 는 인접 건물 기준 추정이라 현장 확인 필요.
 */
import { BUILDINGS } from './campus';
import type { Building } from './types';

export interface GeoPoint { lat: number; lng: number }

export const BUILDING_GEO: Record<string, GeoPoint & { approx?: boolean }> = {
  // 1구역
  human:     { lat: 37.213266, lng: 126.978907 },
  future:    { lat: 37.211106, lng: 126.979866 },
  gym:       { lat: 37.212202, lng: 126.978898, approx: true }, // OSM '체육대학' 위치
  // 2구역
  research:  { lat: 37.209603, lng: 126.979776 },
  inno:      { lat: 37.210129, lng: 126.979381 },
  eng1:      { lat: 37.208905, lng: 126.979484 },
  // 3구역
  eng2:      { lat: 37.208399, lng: 126.979653 },
  eng3:      { lat: 37.208091, lng: 126.979997 },
  eng4:      { lat: 37.207026, lng: 126.979518 },
  ace:       { lat: 37.209020, lng: 126.978611 },
  formative: { lat: 37.207328, lng: 126.978174 },
  student:   { lat: 37.208952, lng: 126.977876 },
  design:    { lat: 37.208059, lng: 126.977646 },
  // 4구역
  library:   { lat: 37.208563, lng: 126.975662 },
  swfusion:  { lat: 37.210071, lng: 126.975042 },
  social:    { lat: 37.209218, lng: 126.972905 },
  lifecare:  { lat: 37.209325, lng: 126.974708 },
  belcanto:  { lat: 37.211358, lng: 126.972635, approx: true }, // OSM '문화예술융합대학' 위치
  // 5구역
  outdoor:   { lat: 37.210700, lng: 126.972200, approx: true },
  music:     { lat: 37.210272, lng: 126.972651 },
  amaranth:  { lat: 37.210900, lng: 126.971800, approx: true },
  dorm:      { lat: 37.210907, lng: 126.971175 }, // 고운기숙사 A·B·C동 중심
  biz:       { lat: 37.211738, lng: 126.970980 },
  // 6구역
  main:      { lat: 37.206663, lng: 126.976445 },
  global:    { lat: 37.206201, lng: 126.976036 },
  rotc:      { lat: 37.206398, lng: 126.974980 },
};

export const CAMPUS_CENTER: GeoPoint = { lat: 37.2100, lng: 126.9758 };
/** 가장 가까운 건물이 이 거리보다 멀면 "캠퍼스 밖"으로 본다 */
export const ON_CAMPUS_MAX_M = 250;

/** 두 좌표 사이 거리(m) — 하버사인 */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface NearbyBuilding { building: Building; distance: number; approx: boolean }

/** 현재 위치에서 가까운 건물 n개 (가까운 순) */
export function nearestBuildings(p: GeoPoint, n = 3): NearbyBuilding[] {
  return BUILDINGS
    .flatMap(b => {
      const g = BUILDING_GEO[b.id];
      return g ? [{ building: b, distance: distanceM(p, g), approx: !!g.approx }] : [];
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, n);
}

export function isOnCampus(p: GeoPoint): boolean {
  const [nearest] = nearestBuildings(p, 1);
  return !!nearest && nearest.distance <= ON_CAMPUS_MAX_M;
}

export function fmtDistance(m: number): string {
  return m < 1000 ? `약 ${Math.max(5, Math.round(m / 5) * 5)}m` : `약 ${(m / 1000).toFixed(1)}km`;
}
