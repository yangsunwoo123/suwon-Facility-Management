// Cloudflare Pages Function · /api/ai-proxy
// 브라우저 → 이 함수(사이트와 같은 origin) → Gemini. API 키는 Cloudflare 암호화 Secret(GEMINI_API_KEY)에만 존재한다.
//
// 배포 (Cloudflare 대시보드):
//   Workers & Pages → 프로젝트 → Settings → Variables and Secrets → Add
//   이름 GEMINI_API_KEY · 값 <키> · Encrypt(Secret) 선택 · Production + Preview 모두 · Save → 재배포
//   (선택) ALLOWED_ORIGINS=https://custom.domain,...   커스텀 도메인을 쓸 때만
//
// 로컬: `.env.local` 의 GEMINI_API_KEY 를 vite.config.ts 의 aiProxyDev 플러그인이 읽어 같은 핸들러를 dev/preview 서버에 붙인다.
// 함수 호출 범위는 public/_routes.json 으로 /api/* 에만 한정한다 (정적 자산은 함수를 거치지 않음).
//
// 요청 본문: { path: "gemini-2.5-flash:generateContent" | "gemini-embedding-001:embedContent", body: <Gemini 요청 본문> }
// 응답: Gemini 응답 JSON 그대로
//
// 남용 방지 (키가 서버에만 있어도 함수 자체가 공개 엔드포인트이므로 필요):
//   · 모델 allowlist (GEMINI_ALLOWED_MODELS 로 덮어쓰기 가능)
//   · origin 검사: 같은 origin(사이트 자신) + ALLOWED_ORIGINS + *.pages.dev 프리뷰 + localhost
//   · 요청 본문 크기 / 이미지 크기 / 텍스트 길이 / 토큰 상한
//   · 인스턴스 메모리 기반 IP별·전체 요청 속도 제한 (RATE_LIMIT_PER_MIN, GLOBAL_LIMIT_PER_MIN)
//   · 오류 응답에 API 키나 Gemini 오류 본문을 포함하지 않음
//
// supabase/functions/ai-proxy/index.ts 와 같은 검증 규칙을 쓴다. 한쪽을 고치면 다른 쪽도 맞출 것.

export interface Env {
  GEMINI_API_KEY?: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_ALLOWED_MODELS?: string;
  RATE_LIMIT_PER_MIN?: string;
  GLOBAL_LIMIT_PER_MIN?: string;
}

/** Cloudflare Pages 가 핸들러에 넘기는 컨텍스트 중 여기서 쓰는 부분만 */
export interface PagesContext {
  request: Request;
  env: Env;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const ALLOWED_PATH = /^([a-z0-9.-]{3,64}):(generateContent|embedContent)$/;

const DEFAULT_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-embedding-001'];
const DEFAULT_ORIGINS = ['https://suwon-facility-management.pages.dev', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'];

const MAX_BODY_BYTES = 4 * 1024 * 1024;        // 요청 본문 전체 (이미지 1장 ≈ 0.3 MB base64)
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;       // inline_data 한 개 (base64 문자열 길이 기준)
const MAX_IMAGE_PARTS = 4;
const MAX_TEXT_CHARS = 60_000;                 // 모든 text 파트 합계
const MAX_OUTPUT_TOKENS = 8_192;
const MAX_EMBED_CHARS = 8_000;
const UPSTREAM_TIMEOUT_MS = 60_000;

function envInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function envList(raw: string | undefined, fallback: string[]): string[] {
  const t = raw?.trim();
  if (!t) return fallback;
  return t.split(',').map(s => s.trim()).filter(Boolean);
}

// ── origin 검사 ────────────────────────────────────────────────────
function originAllowed(origin: string | null, self: string, allowed: string[]): boolean {
  if (!origin) return true; // 브라우저가 아닌 호출(curl 등)은 CORS 대상이 아님 → 속도 제한으로 방어
  if (allowed.includes('*')) return true;
  if (origin === self) return true; // 같은 사이트에서 온 요청 (배포·프리뷰·로컬 모두 여기에 해당)
  if (allowed.includes(origin)) return true;
  // Cloudflare Pages 프리뷰 배포 (<hash>.<project>.pages.dev) 허용
  try {
    const host = new URL(origin).hostname;
    return allowed.some(o => {
      try { return host.endsWith('.' + new URL(o).hostname); } catch { return false; }
    });
  } catch {
    return false;
  }
}

function corsHeaders(origin: string | null, self: string, allowed: string[]): Record<string, string> {
  const allow = allowed.includes('*') ? '*' : (origin && originAllowed(origin, self, allowed) ? origin : self);
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
}

// ── 속도 제한 (인스턴스 메모리, 1분 고정 윈도우) ───────────────────────
const perIp = new Map<string, { windowStart: number; count: number }>();
let globalWindow = { windowStart: 0, count: 0 };

function clientIp(req: Request): string {
  return req.headers.get('cf-connecting-ip')
    ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? req.headers.get('x-real-ip')
    ?? 'unknown';
}

function rateLimited(ip: string, perMin: number, globalPerMin: number): boolean {
  const now = Date.now();
  const minute = Math.floor(now / 60_000);

  if (globalWindow.windowStart !== minute) globalWindow = { windowStart: minute, count: 0 };
  if (++globalWindow.count > globalPerMin) return true;

  if (perIp.size > 5_000) perIp.clear(); // 메모리 상한
  const entry = perIp.get(ip);
  if (!entry || entry.windowStart !== minute) {
    perIp.set(ip, { windowStart: minute, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > perMin;
}

// ── 요청 본문 검증 ───────────────────────────────────────────────────
type Json = Record<string, unknown>;

function isObj(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function pick(src: Json, keys: string[]): Json {
  const out: Json = {};
  for (const k of keys) if (k in src) out[k] = src[k];
  return out;
}

/** 파트 배열 검증 + 허용 필드만 복사. 실패 시 오류 문자열 */
function sanitizeParts(parts: unknown, budget: { text: number; images: number }): unknown[] | string {
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > 16) return 'parts invalid';
  const out: unknown[] = [];
  for (const p of parts) {
    if (!isObj(p)) return 'part invalid';
    if (typeof p.text === 'string') {
      budget.text -= p.text.length;
      if (budget.text < 0) return 'text too long';
      out.push({ text: p.text });
      continue;
    }
    const inline = (p.inline_data ?? p.inlineData) as unknown;
    if (isObj(inline)) {
      const mime = inline.mime_type ?? inline.mimeType;
      const data = inline.data;
      if (typeof mime !== 'string' || !/^image\/(jpeg|png|webp|heic|heif)$/.test(mime)) return 'image type not allowed';
      if (typeof data !== 'string' || data.length === 0) return 'image data invalid';
      if (data.length > MAX_IMAGE_BYTES) return 'image too large';
      if (--budget.images < 0) return 'too many images';
      out.push({ inline_data: { mime_type: mime, data } });
      continue;
    }
    return 'unsupported part';
  }
  return out;
}

function sanitizeGenerate(body: Json): Json | string {
  const budget = { text: MAX_TEXT_CHARS, images: MAX_IMAGE_PARTS };
  if (!Array.isArray(body.contents) || body.contents.length === 0 || body.contents.length > 20) return 'contents invalid';
  const contents: unknown[] = [];
  for (const c of body.contents) {
    if (!isObj(c)) return 'content invalid';
    const parts = sanitizeParts(c.parts, budget);
    if (typeof parts === 'string') return parts;
    const role = c.role === 'model' ? 'model' : 'user';
    contents.push({ role, parts });
  }
  const out: Json = { contents };

  if (body.systemInstruction !== undefined) {
    if (!isObj(body.systemInstruction)) return 'systemInstruction invalid';
    const parts = sanitizeParts(body.systemInstruction.parts, budget);
    if (typeof parts === 'string') return parts;
    out.systemInstruction = { parts };
  }

  if (body.generationConfig !== undefined) {
    if (!isObj(body.generationConfig)) return 'generationConfig invalid';
    const gc = pick(body.generationConfig, ['temperature', 'topP', 'topK', 'maxOutputTokens', 'responseMimeType', 'responseSchema', 'stopSequences']);
    const max = typeof gc.maxOutputTokens === 'number' ? gc.maxOutputTokens : MAX_OUTPUT_TOKENS;
    gc.maxOutputTokens = Math.min(Math.max(1, Math.floor(max)), MAX_OUTPUT_TOKENS);
    if (gc.responseSchema !== undefined && JSON.stringify(gc.responseSchema).length > 20_000) return 'responseSchema too large';
    out.generationConfig = gc;
  } else {
    out.generationConfig = { maxOutputTokens: MAX_OUTPUT_TOKENS };
  }

  if (body.safetySettings !== undefined) out.safetySettings = body.safetySettings;
  return out;
}

function sanitizeEmbed(body: Json): Json | string {
  if (!isObj(body.content)) return 'content invalid';
  const parts = sanitizeParts(body.content.parts, { text: MAX_EMBED_CHARS, images: 0 });
  if (typeof parts === 'string') return parts;
  const out: Json = { content: { parts } };
  if (typeof body.taskType === 'string' && /^[A-Z_]{3,40}$/.test(body.taskType)) out.taskType = body.taskType;
  if (typeof body.outputDimensionality === 'number') out.outputDimensionality = Math.min(Math.max(1, Math.floor(body.outputDimensionality)), 3072);
  return out;
}

// ── 핸들러 ─────────────────────────────────────────────────────────
export async function handleAiProxy(req: Request, env: Env): Promise<Response> {
  const self = new URL(req.url).origin;
  const allowedOrigins = envList(env.ALLOWED_ORIGINS, DEFAULT_ORIGINS);
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin, self, allowedOrigins);
  const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(data), { status, headers: { ...cors, ...extra, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!originAllowed(origin, self, allowedOrigins)) return json({ error: 'origin not allowed' }, 403);

  const ip = clientIp(req);
  if (rateLimited(ip, envInt(env.RATE_LIMIT_PER_MIN, 30), envInt(env.GLOBAL_LIMIT_PER_MIN, 300))) {
    return json({ error: 'too many requests' }, 429, { 'Retry-After': '60' });
  }

  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return json({ error: 'AI not configured' }, 503);

  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return json({ error: 'payload too large' }, 413);

  let payload: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'payload too large' }, 413);
    payload = JSON.parse(text);
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  if (!isObj(payload) || typeof payload.path !== 'string') return json({ error: 'path required' }, 400);

  const m = ALLOWED_PATH.exec(payload.path);
  if (!m) return json({ error: 'path not allowed' }, 400);
  const [, model, method] = m;
  const allowedModels = new Set(envList(env.GEMINI_ALLOWED_MODELS, DEFAULT_MODELS));
  if (!allowedModels.has(model)) return json({ error: 'model not allowed' }, 400);
  if (method === 'embedContent' && !model.includes('embedding')) return json({ error: 'model not allowed' }, 400);
  if (method === 'generateContent' && model.includes('embedding')) return json({ error: 'model not allowed' }, 400);

  if (!isObj(payload.body)) return json({ error: 'body required' }, 400);
  const clean = method === 'generateContent' ? sanitizeGenerate(payload.body) : sanitizeEmbed(payload.body);
  if (typeof clean === 'string') return json({ error: clean }, 400);

  let upstream: Response;
  try {
    upstream = await fetch(`${GEMINI_BASE}/${model}:${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(clean),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return json({ error: 'upstream unavailable' }, 502);
  }

  const text = await upstream.text();
  if (!upstream.ok) {
    // Gemini 오류 본문을 그대로 돌려주지 않는다 (키·내부 정보 유출 방지). 상태 코드만 전달
    console.warn('[ai-proxy] upstream', upstream.status, text.replaceAll(key, '[redacted]').slice(0, 300));
    const status = upstream.status === 429 ? 429 : upstream.status >= 500 ? 502 : 400;
    return json({ error: 'upstream error', status: upstream.status }, status);
  }
  return new Response(text, { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** Cloudflare Pages 진입점 (functions/api/ai-proxy.ts → /api/ai-proxy) */
export const onRequest = (context: PagesContext): Promise<Response> => handleAiProxy(context.request, context.env);
