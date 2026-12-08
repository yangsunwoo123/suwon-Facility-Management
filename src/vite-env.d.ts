/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Supabase 프로젝트 URL (https://xxxx.supabase.co). 없으면 localStorage 단독 모드 */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon public key */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** AI 프록시(Edge Function) URL. 미지정 시 `${VITE_SUPABASE_URL}/functions/v1/ai-proxy` */
  readonly VITE_AI_PROXY_URL?: string;
  /** 데모 전용: 브라우저에서 Gemini 직접 호출 (키 노출됨 — 발표 데모 외 사용 금지) */
  readonly VITE_GEMINI_API_KEY?: string;
  /** Gemini 생성 모델 ID (기본 gemini-2.5-flash) */
  readonly VITE_GEMINI_MODEL?: string;
}
