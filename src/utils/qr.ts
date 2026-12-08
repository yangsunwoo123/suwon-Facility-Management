/**
 * B-2 · QR 현장 신고
 * 스티커 QR = `${origin}/user?b=<buildingId>&f=<층>&loc=<위치>`
 * 사용자 앱은 진입 시 readQrContext()로 위치를 미리 채우고, URL은 깨끗하게 정리한다.
 */
import QRCode from 'qrcode';
import { BUILDINGS } from '../data/campus';

export interface QrContext {
  buildingId: string;
  buildingName: string;
  floor?: string;
  location?: string;
}

const MAX_FLOOR_LEN = 10;
const MAX_LOCATION_LEN = 60;

/** URL 파라미터 → 짧은 일반 텍스트. 제어문자·꺾쇠 제거, 길이 제한. 비면 undefined */
function cleanParam(v: string | null, max: number): string | undefined {
  if (!v) return undefined;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  return s || undefined;
}

export function readQrContext(search: string = window.location.search): QrContext | null {
  const p = new URLSearchParams(search);
  const b = p.get('b');
  if (!b || b.length > 32) return null;
  // 건물 ID 는 campus.ts 의 목록에 있는 값만 허용 (이름은 URL 이 아니라 목록에서 가져온다)
  const building = BUILDINGS.find(x => x.id === b);
  if (!building) return null;
  return {
    buildingId: building.id,
    buildingName: building.name,
    floor: cleanParam(p.get('f'), MAX_FLOOR_LEN),
    location: cleanParam(p.get('loc'), MAX_LOCATION_LEN),
  };
}

/** 주소창의 QR 파라미터 제거 (새로고침 시 다시 프리필되지 않도록) */
export function clearQrParams(): void {
  const url = new URL(window.location.href);
  ['b', 'f', 'loc'].forEach(k => url.searchParams.delete(k));
  window.history.replaceState({}, '', url.pathname + (url.search || ''));
}

export function buildQrUrl(ctx: { buildingId: string; floor?: string; location?: string }, origin = window.location.origin): string {
  const p = new URLSearchParams({ b: ctx.buildingId });
  if (ctx.floor) p.set('f', ctx.floor);
  if (ctx.location) p.set('loc', ctx.location);
  return `${origin}/user?${p.toString()}`;
}

export async function makeQrDataUrl(text: string, size = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

export async function makeQrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } });
}
