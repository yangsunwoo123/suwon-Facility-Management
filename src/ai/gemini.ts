/**
 * Gemini 호출 계층
 *
 * 호출 우선순위:
 *   1. Edge Function 프록시 (VITE_AI_PROXY_URL 또는 `${VITE_SUPABASE_URL}/functions/v1/ai-proxy`)
 *      → API 키가 서버에만 존재. 운영 권장.
 *   2. 브라우저 직접 호출 (VITE_GEMINI_API_KEY) → 키가 번들에 노출됨. 발표 데모 전용.
 *   3. 둘 다 없으면 null 반환 → 호출부는 규칙 기반(offline) 추정으로 폴백한다.
 */
import { supabaseUrl } from '../lib/supabase';

export type AiMode = 'edge' | 'direct' | 'off';

const GEN_MODEL = import.meta.env.VITE_GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
const EMBED_MODEL = 'gemini-embedding-001';
const EMBED_DIM = 256;
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

function proxyUrl(): string {
  const explicit = import.meta.env.VITE_AI_PROXY_URL?.trim();
  if (explicit) return explicit;
  const sb = supabaseUrl();
  return sb ? `${sb.replace(/\/$/, '')}/functions/v1/ai-proxy` : '';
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
      // anon 키는 공개 키이지만 프록시가 무작위 호출을 거르는 데 사용한다 (ai-proxy/index.ts 참고)
      const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
      const res = await fetch(proxyUrl(), {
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
  if (opts.imageDataUrl) {
    const { mimeType, data } = splitDataUrl(opts.imageDataUrl);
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
