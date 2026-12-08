/**
 * 보조 기능 · 체육시설 반납 사진 AI 점검
 * 반납 현장 사진을 보고 청결도·훼손 여부를 판정하고, 제재가 필요하면 사유를 추천한다.
 * 사용자 앱(반납 전 셀프 점검)과 대관팀 관리자 앱(반납 승인 전 점검) 양쪽에서 쓴다.
 * AI 미연결이면 "수동 확인 필요" 결과를 돌려준다.
 */
import type { PenaltyReason } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';

export interface ReturnInspection {
  /** 반납 승인 가능해 보이는가 */
  ok: boolean;
  /** 0~100 (높을수록 깨끗) */
  cleanliness: number;
  damage: boolean;
  /** 발견된 문제 0~4개 */
  issues: string[];
  /** 1~2문장 요약 */
  summary: string;
  suggestedPenalty: PenaltyReason | null;
  /** 0~1 */
  confidence: number;
  /** 사진이 실제 체육시설 현장으로 보이는가 */
  isFacilityPhoto: boolean;
  model: string;
  analyzedAt: string;
}

const PENALTIES: PenaltyReason[] = ['시설 훼손', '시설 불결 사용', '규정 위반', '기타'];

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    isFacilityPhoto: { type: 'BOOLEAN', description: '운동장·코트 등 체육시설 현장 사진인가' },
    cleanliness: { type: 'INTEGER', description: '0~100. 쓰레기·음료·장비 방치가 없으면 높게' },
    damage: { type: 'BOOLEAN', description: '골대·네트·펜스·바닥 등 시설물 파손이 보이는가' },
    issues: { type: 'ARRAY', items: { type: 'STRING' }, description: '발견된 문제 0~4개. 짧은 명사구. 예) 벤치 옆 음료수병 방치' },
    summary: { type: 'STRING', description: '관리자에게 보여줄 1~2문장 요약' },
    suggestedPenalty: { type: 'STRING', enum: [...PENALTIES, 'none'], description: '제재가 필요하면 분류, 아니면 none' },
    confidence: { type: 'NUMBER', description: '0~1. 사진이 어둡거나 일부만 보이면 낮게' },
  },
  required: ['isFacilityPhoto', 'cleanliness', 'damage', 'issues', 'summary', 'suggestedPenalty', 'confidence'],
};

interface Raw {
  isFacilityPhoto: boolean; cleanliness: number; damage: boolean; issues: string[];
  summary: string; suggestedPenalty: string; confidence: number;
}

/** http(s) 사진(Supabase Storage 등)을 data URL 로 변환. 이미 data URL 이면 그대로 */
export async function toDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`image fetch failed: ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

function manual(reason: string): ReturnInspection {
  return {
    ok: false, cleanliness: 0, damage: false, issues: [], summary: reason, suggestedPenalty: null,
    confidence: 0, isFacilityPhoto: true, model: 'offline', analyzedAt: new Date().toISOString(),
  };
}

export async function inspectReturnPhoto(imageUrl: string, facilityName: string): Promise<ReturnInspection> {
  if (!aiAvailable()) return manual('AI 미연결 — 사진을 직접 확인해 주세요.');
  let dataUrl: string;
  try { dataUrl = await toDataUrl(imageUrl); }
  catch { return manual('사진을 불러오지 못해 자동 점검을 건너뛰었습니다. 직접 확인해 주세요.'); }
  try {
    const raw = await generateJson<Raw>({
      prompt: [
        `대학 체육시설(${facilityName}) 대관 후 반납 사진입니다. 시설 관리자 관점에서 사용 후 상태를 점검하세요.`,
        '확인 항목: (1) 쓰레기·음료·개인 장비 방치 (2) 골대·네트·펜스·바닥·벤치 등 시설물 파손 (3) 원래 위치에서 이동된 장비.',
        '정상 마모·원래 있던 설비는 문제로 잡지 마세요. 사진이 시설과 무관하면 isFacilityPhoto=false.',
        '제재 추천 기준: 파손 → "시설 훼손", 쓰레기·오염 방치 → "시설 불결 사용", 그 외 규정 위반 정황 → "규정 위반", 문제 없음 → none.',
      ].join('\n'),
      imageDataUrl: dataUrl,
      schema: SCHEMA,
      temperature: 0.2,
    });
    if (!raw) return manual('AI 응답이 없어 자동 점검을 건너뛰었습니다. 직접 확인해 주세요.');
    const cleanliness = Math.max(0, Math.min(100, Math.round(Number(raw.cleanliness) || 0)));
    const damage = raw.damage === true;
    const penalty = (PENALTIES as string[]).includes(raw.suggestedPenalty) ? (raw.suggestedPenalty as PenaltyReason) : null;
    const isFacilityPhoto = raw.isFacilityPhoto !== false;
    return {
      ok: isFacilityPhoto && !damage && cleanliness >= 60 && !penalty,
      cleanliness, damage,
      issues: Array.isArray(raw.issues) ? raw.issues.filter(Boolean).slice(0, 4) : [],
      summary: raw.summary || (damage ? '시설물 파손 흔적이 보입니다.' : '특이 사항이 보이지 않습니다.'),
      suggestedPenalty: penalty,
      confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
      isFacilityPhoto,
      model: aiModelName(),
      analyzedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn('[ai] 반납 사진 점검 실패', e);
    return manual('자동 점검 중 오류가 발생했습니다. 직접 확인해 주세요.');
  }
}
