/**
 * A-2 · 접수 전 중복 신고 감지
 *
 * 1) 같은 건물의 미해결 신고만 후보로 둔다 (완료·반려 제외).
 * 2) 한국어에 잘 맞는 문자 바이그램 Jaccard 유사도 + 분류/위치 일치 보너스로 1차 점수.
 * 3) AI 연결 시 Gemini 임베딩 코사인 유사도를 섞어 의미 유사(표현이 달라도 같은 문제)를 잡는다.
 *    임베딩은 localStorage에 캐시해 같은 신고를 다시 계산하지 않는다.
 */
import type { IssueCategory, IssueReport } from '../data/types';
import { aiAvailable, cosine, embedText } from './gemini';

export interface DuplicateCandidate {
  title: string;
  description: string;
  category: IssueCategory | '';
  buildingId: string;
  location?: string;
}

export interface DuplicateMatch {
  report: IssueReport;
  /** 0~1 */
  score: number;
  reason: string;
}

const THRESHOLD = 0.42;
const EMB_CACHE_KEY = 'suwon_embeddings_v1';

function normalize(s: string): string {
  return s.toLowerCase().replace(/[\s\p{P}]/gu, '');
}

function bigrams(s: string): Set<string> {
  const n = normalize(s);
  const out = new Set<string>();
  for (let i = 0; i < n.length - 1; i++) out.add(n.slice(i, i + 2));
  if (n.length === 1) out.add(n);
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export function lexicalScore(c: DuplicateCandidate, r: IssueReport): number {
  const cText = `${c.title} ${c.description}`;
  const rText = `${r.title} ${r.description}`;
  let s = jaccard(bigrams(cText), bigrams(rText));
  // 제목끼리의 유사도를 별도로 반영 (설명이 길면 전체 Jaccard가 희석됨)
  s = Math.max(s, jaccard(bigrams(c.title), bigrams(r.title)) * 0.9);
  if (c.category && c.category === r.category) s += 0.15;
  if (c.location && r.location) {
    const a = normalize(c.location), b = normalize(r.location);
    if (a && b && (a.includes(b) || b.includes(a))) s += 0.15;
  }
  return Math.min(1, s);
}

function reportText(r: IssueReport): string {
  return `${r.buildingName} ${r.location ?? ''} ${r.title}. ${r.description}`;
}

function loadEmbCache(): Record<string, number[]> {
  try { return JSON.parse(localStorage.getItem(EMB_CACHE_KEY) ?? '{}'); } catch { return {}; }
}
function saveEmbCache(c: Record<string, number[]>) {
  try { localStorage.setItem(EMB_CACHE_KEY, JSON.stringify(c)); } catch { /* 용량 초과 시 무시 */ }
}

async function embeddingFor(r: IssueReport, cache: Record<string, number[]>): Promise<number[] | null> {
  const key = `${r.id}:${r.updatedAt}`;
  if (cache[key]) return cache[key];
  const v = await embedText(reportText(r));
  if (v) { cache[key] = v; }
  return v;
}

/** 후보 신고와 유사한 미해결 신고를 점수 순으로 돌려준다 (최대 3개) */
export async function findDuplicates(c: DuplicateCandidate, all: IssueReport[]): Promise<DuplicateMatch[]> {
  const open = all.filter(r =>
    r.status !== '완료' && r.midStatus !== '반려' && !r.duplicateOf &&
    (c.buildingId ? r.buildingId === c.buildingId : true),
  );
  if (open.length === 0 || (!c.title.trim() && !c.description.trim())) return [];

  const scored = open.map(r => ({ r, lex: lexicalScore(c, r) }));

  // 의미 유사도 (AI 연결 시, 상위 8건만)
  if (aiAvailable()) {
    try {
      const candidateText = `${c.location ?? ''} ${c.title}. ${c.description}`;
      const cv = await embedText(candidateText);
      if (cv) {
        const cache = loadEmbCache();
        const top = [...scored].sort((a, b) => b.lex - a.lex).slice(0, 8);
        await Promise.all(top.map(async s => {
          const rv = await embeddingFor(s.r, cache);
          if (rv) {
            const sem = cosine(cv, rv); // 보통 0.5~0.95 범위
            const semNorm = Math.max(0, (sem - 0.55) / 0.4); // 0.55 → 0, 0.95 → 1
            const catBonus = c.category && c.category === s.r.category ? 0.1 : 0;
            s.lex = Math.max(s.lex, Math.min(1, semNorm + catBonus));
          }
        }));
        saveEmbCache(cache);
      }
    } catch (e) {
      console.warn('[ai] 임베딩 비교 실패 — 어휘 유사도만 사용', e);
    }
  }

  return scored
    .filter(s => s.lex >= THRESHOLD)
    .sort((a, b) => b.lex - a.lex)
    .slice(0, 3)
    .map(s => ({
      report: s.r,
      score: Math.round(s.lex * 100) / 100,
      reason: s.r.category === c.category
        ? `같은 건물 · 같은 분류(${s.r.category}) · 내용 유사`
        : '같은 건물 · 내용 유사',
    }));
}
