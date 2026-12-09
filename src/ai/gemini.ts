/**
 * Gemini 호출 계층
 *
 * 호출 우선순위:
 *   1. 서버 프록시 → API 키가 서버에만 존재. 항상 이 경로가 기본.
 *      VITE_AI_PROXY_URL > `${VITE_SUPABASE_URL}/functions/v1/ai-proxy` > 같은 origin 의 `/api/ai-proxy`
 *      (`/api/ai-proxy` 는 배포에서는 Cloudflare Pages Function, 로컬에서는 vite.config.ts 의 aiProxyDev 가 서빙)
 *   2. 브라우저 직접 호출 (VITE_GEMINI_API_KEY) → 키가 번들에 노출됨. 프록시가 고장났을 때의 데모 비상용.
 *   3. 프록시가 503(키 미설정)·연결 실패이고 직접 키도 없으면 null 반환 → 호출부는 규칙 기반(offline) 추정으로 폴백한다.
 */
import { supabaseUrl } from '../lib/supabase';

export type AiMode = 'edge' | 'direct' | 'off';

const GEN_MODEL = import.meta.env.VITE_GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
const EMBED_MODEL = 'gemini-embedding-001';
const EMBED_DIM = 256;
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const SAME_ORIGIN_PROXY = '/api/ai-proxy';

function proxyUrl(): string {
  const explicit = import.meta.env.VITE_AI_PROXY_URL?.trim();
  if (explicit) return explicit;
  const sb = supabaseUrl();
  return sb ? `${sb.replace(/\/$/, '')}/functions/v1/ai-proxy` : SAME_ORIGIN_PROXY;
}

/** 현재 사용하는 프록시 주소 (시스템 콘솔 표시용) */
export function aiProxyUrl(): string {
  return proxyUrl();
}

function directKey(): string {
  return import.meta.env.VITE_GEMINI_API_KEY?.trim() ?? '';
}

// 프록시가 아직 배포되지 않았을 때 매 호출마다 실패하지 않도록 1회 기억
let proxyBroken = false;

export function aiMode(): AiMode {
  if (proxyUrl()) return 'edge';
  if (directKey()) return 'direct';
  return 'off';
}

export function aiAvailable(): boolean {
  const mode = aiMode();
  if (mode === 'off') return false;
  // 프록시가 고장난 것으로 확인됐고 직접 호출 키도 없으면 사실상 미연결 → 화면은 바로 오프라인 폴백으로
  if (mode === 'edge' && proxyBroken && !directKey()) return false;
  return true;
}

export function aiModelName(): string {
  return GEN_MODEL;
}


async function callGemini(path: string, body: unknown): Promise<unknown> {
  const mode = aiMode();
  if (mode === 'off') return null;

  if (mode === 'edge' && !proxyBroken) {
    try {
      // Supabase Edge Function 을 쓸 때만: anon 키는 공개 키이지만 프록시가 무작위 호출을 거르는 데 사용한다.
      // 같은 origin 의 /api/ai-proxy(Cloudflare Pages Function)는 anon 키를 요구하지 않는다.
      const url = proxyUrl();
      const anon = url === SAME_ORIGIN_PROXY ? '' : (import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(anon ? { apikey: anon, Authorization: `Bearer ${anon}` } : {}),
        },
        body: JSON.stringify({ path, body }),
      });
      if (res.ok) return await res.json();
      // 429(속도 제한)는 일시적 → 프록시를 포기하지 않는다
      if (res.status === 404 || res.status === 401 || res.status === 403 || res.status >= 500) proxyBroken = true;
      console.warn('[ai] 프록시 응답 오류', res.status);
    } catch {
      proxyBroken = true;
      console.warn('[ai] 프록시 연결 실패');
    }
  }

  const key = directKey();
  if (!key) return null;
  // 데모 전용 직접 호출. 키는 URL 쿼리가 아니라 헤더로 보내 브라우저 히스토리·프록시 로그에 남지 않게 한다
  const res = await fetch(`${GEMINI_BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    // 오류 본문에 키가 섞여 들어오는 경우를 대비해 마스킹
    throw new Error(`Gemini ${res.status}: ${text.replaceAll(key, '[redacted]').slice(0, 200)}`);
  }
  return res.json();
}

export interface GenerateOptions {
  prompt: string;
  /** data URL 또는 base64. 이미지가 있으면 멀티모달 요청 */
  imageDataUrl?: string;
  /** 여러 장을 보낼 때(기준 사진 + 반납 사진 등). imageDataUrl 뒤에 순서대로 붙는다 */
  imageDataUrls?: string[];
  /** Gemini responseSchema (OpenAPI 서브셋) */
  schema?: Record<string, unknown>;
  temperature?: number;
  systemInstruction?: string;
}

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const m = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (!m) return { mimeType: 'image/jpeg', data: dataUrl };
  return { mimeType: m[1], data: m[2] };
}

/** JSON 응답을 요구하는 생성 호출. AI 미연결/실패 시 null */
export async function generateJson<T>(opts: GenerateOptions): Promise<T | null> {
  const parts: unknown[] = [{ text: opts.prompt }];
  for (const img of [opts.imageDataUrl, ...(opts.imageDataUrls ?? [])]) {
    if (!img) continue;
    const { mimeType, data } = splitDataUrl(img);
    parts.push({ inline_data: { mime_type: mimeType, data } });
  }
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: opts.temperature ?? 0.2,
      responseMimeType: 'application/json',
      ...(opts.schema ? { responseSchema: opts.schema } : {}),
    },
  };
  if (opts.systemInstruction) body.systemInstruction = { parts: [{ text: opts.systemInstruction }] };

  const json = await callGemini(`${GEN_MODEL}:generateContent`, body) as
    | { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    | null;
  const text = json?.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? '';
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    // 코드펜스로 감싸져 오는 경우 방어
    const m = /\{[\s\S]*\}/.exec(text);
    return m ? (JSON.parse(m[0]) as T) : null;
  }
}

/** 텍스트 임베딩 (256차원). AI 미연결/실패 시 null */
export async function embedText(text: string): Promise<number[] | null> {
  const json = await callGemini(`${EMBED_MODEL}:embedContent`, {
    content: { parts: [{ text }] },
    taskType: 'SEMANTIC_SIMILARITY',
    outputDimensionality: EMBED_DIM,
  }) as { embedding?: { values?: number[] } } | null;
  return json?.embedding?.values ?? null;
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}
