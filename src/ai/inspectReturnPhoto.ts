/**
 * 보조 기능 · 체육시설 반납 사진 AI 점검
 * 반납 현장 사진을 보고 청결도·훼손 여부를 판정하고, 제재가 필요하면 사유를 추천한다.
 * 사용자 앱(반납 전 셀프 점검)과 대관팀 관리자 앱(반납 승인 전 점검) 양쪽에서 쓴다.
 * AI 미연결이면 "수동 확인 필요" 결과를 돌려준다.
 */
import type { PenaltyReason, ReturnPhoto, ReturnPhotoVerdict, ReturnReview } from '../data/types';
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
  /** 기준 사진과 같은 자리에서 찍은 것으로 보이는가(기준 사진이 없으면 true) */
  matchesReference: boolean;
  model: string;
  analyzedAt: string;
}

export interface InspectOptions {
  /** 지정 촬영 위치 이름. 예) 골대 (왼쪽) */
  checkpointLabel?: string;
  /** 대관팀이 미리 찍어 둔 같은 자리 기준 사진(data URL) */
  referenceDataUrl?: string;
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
    matchesReference: { type: 'BOOLEAN', description: '기준 사진이 주어졌을 때, 같은 시설의 같은 자리를 비슷한 방향에서 찍었는가. 기준 사진이 없으면 true' },
  },
  required: ['isFacilityPhoto', 'cleanliness', 'damage', 'issues', 'summary', 'suggestedPenalty', 'confidence', 'matchesReference'],
};

interface Raw {
  isFacilityPhoto: boolean; cleanliness: number; damage: boolean; issues: string[];
  summary: string; suggestedPenalty: string; confidence: number; matchesReference?: boolean;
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
    confidence: 0, isFacilityPhoto: true, matchesReference: true, model: 'offline', analyzedAt: new Date().toISOString(),
  };
}

export async function inspectReturnPhoto(imageUrl: string, facilityName: string, opts: InspectOptions = {}): Promise<ReturnInspection> {
  if (!aiAvailable()) return manual('AI 미연결 — 사진을 직접 확인해 주세요.');
  let dataUrl: string;
  try { dataUrl = await toDataUrl(imageUrl); }
  catch { return manual('사진을 불러오지 못해 자동 점검을 건너뛰었습니다. 직접 확인해 주세요.'); }
  const hasRef = !!opts.referenceDataUrl;
  try {
    const raw = await generateJson<Raw>({
      prompt: [
        `대학 체육시설(${facilityName}) 대관 후 반납 사진입니다. 시설 관리자 관점에서 사용 후 상태를 점검하세요.`,
        opts.checkpointLabel ? `지정 촬영 위치: "${opts.checkpointLabel}". 이 자리에서 찍은 사진이어야 합니다.` : '',
        hasRef
          ? '첫 번째 이미지는 대관팀이 미리 찍어 둔 같은 자리의 기준 사진(정상 상태), 두 번째 이미지가 이번 반납 사진입니다. 두 장을 나란히 비교해 달라진 점(쓰레기·장비 위치·파손)만 문제로 잡고, 같은 자리를 찍은 것이 아니면 matchesReference=false.'
          : '기준 사진은 없습니다. matchesReference=true.',
        '확인 항목: (1) 쓰레기·음료·개인 장비 방치 (2) 골대·네트·펜스·바닥·벤치 등 시설물 파손 (3) 원래 위치에서 이동된 장비.',
        '정상 마모·원래 있던 설비는 문제로 잡지 마세요. 사진이 시설과 무관하면 isFacilityPhoto=false.',
        '제재 추천 기준: 파손 → "시설 훼손", 쓰레기·오염 방치 → "시설 불결 사용", 그 외 규정 위반 정황 → "규정 위반", 문제 없음 → none.',
      ].filter(Boolean).join('\n'),
      imageDataUrl: hasRef ? opts.referenceDataUrl : dataUrl,
      imageDataUrls: hasRef ? [dataUrl] : [],
      schema: SCHEMA,
      temperature: 0.2,
    });
    if (!raw) return manual('AI 응답이 없어 자동 점검을 건너뛰었습니다. 직접 확인해 주세요.');
    const cleanliness = Math.max(0, Math.min(100, Math.round(Number(raw.cleanliness) || 0)));
    const damage = raw.damage === true;
    const penalty = (PENALTIES as string[]).includes(raw.suggestedPenalty) ? (raw.suggestedPenalty as PenaltyReason) : null;
    const isFacilityPhoto = raw.isFacilityPhoto !== false;
    const matchesReference = hasRef ? raw.matchesReference !== false : true;
    return {
      ok: isFacilityPhoto && matchesReference && !damage && cleanliness >= 60 && !penalty,
      cleanliness, damage,
      issues: Array.isArray(raw.issues) ? raw.issues.filter(Boolean).slice(0, 4) : [],
      summary: raw.summary || (damage ? '시설물 파손 흔적이 보입니다.' : '특이 사항이 보이지 않습니다.'),
      suggestedPenalty: penalty,
      confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
      isFacilityPhoto,
      matchesReference,
      model: aiModelName(),
      analyzedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn('[ai] 반납 사진 점검 실패', e);
    return manual('자동 점검 중 오류가 발생했습니다. 직접 확인해 주세요.');
  }
}

// ── 지정 위치 사진 묶음 점검(반납 게이트) ───────────────────────────

export interface ReturnSetResult {
  review: ReturnReview;
  /** 판정이 붙은 사진들(입력 순서 유지) */
  photos: ReturnPhoto[];
  /** 미통과 위치 이름들 */
  failedLabels: string[];
  /** 사용자에게 보여줄 한 줄 */
  headline: string;
  reviewedAt: string;
}

function toVerdict(r: ReturnInspection): ReturnPhotoVerdict {
  return {
    ok: r.ok, cleanliness: r.cleanliness, damage: r.damage, issues: r.issues, summary: r.summary,
    suggestedPenalty: r.suggestedPenalty, confidence: r.confidence, isFacilityPhoto: r.isFacilityPhoto,
    matchesReference: r.matchesReference, model: r.model,
  };
}

/**
 * 지정 위치 사진을 한 장씩 점검해 전체 통과 여부를 정한다.
 * 모든 사진이 통과해야 'ai-passed'. AI 미연결이면 'ai-unavailable'(대관팀 수동 확인).
 * 한 장이라도 미통과면 'ai-failed'(반납 보류 → 대관팀 확인).
 */
export async function inspectReturnSet(
  photos: ReturnPhoto[],
  facilityName: string,
  references: Record<string, string | undefined> = {},
  onProgress?: (done: number, total: number) => void,
): Promise<ReturnSetResult> {
  const reviewedAt = new Date().toISOString();
  if (!aiAvailable()) {
    return { review: 'ai-unavailable', photos, failedLabels: [], headline: 'AI 미연결 — 대관팀이 사진을 직접 확인합니다', reviewedAt };
  }
  const out: ReturnPhoto[] = [];
  let offline = false;
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    const r = await inspectReturnPhoto(p.url, facilityName, { checkpointLabel: p.label, referenceDataUrl: references[p.checkpointId] });
    if (r.model === 'offline') offline = true;
    out.push({ ...p, verdict: toVerdict(r) });
    onProgress?.(i + 1, photos.length);
  }
  if (offline) {
    return { review: 'ai-unavailable', photos: out, failedLabels: [], headline: '자동 점검을 끝내지 못했습니다 — 대관팀이 직접 확인합니다', reviewedAt };
  }
  const failed = out.filter(p => p.verdict && !p.verdict.ok);
  if (failed.length === 0) {
    return { review: 'ai-passed', photos: out, failedLabels: [], headline: `${out.length}곳 모두 통과 — 반납이 완료됩니다`, reviewedAt };
  }
  const first = failed[0].verdict!;
  const why = !first.isFacilityPhoto ? '시설 사진이 아님' : !first.matchesReference ? '지정 위치가 아님' : first.damage ? '파손 의심' : (first.issues[0] || '정리 미흡');
  return {
    review: 'ai-failed', photos: out, failedLabels: failed.map(p => p.label),
    headline: `${failed.length}곳 미통과 (${failed[0].label}: ${why}) — 정리 후 다시 찍거나 대관팀 확인을 요청하세요`,
    reviewedAt,
  };
}
