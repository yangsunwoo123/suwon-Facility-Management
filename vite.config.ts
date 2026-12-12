import { defineConfig, loadEnv, type Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { handleAiProxy, type Env as AiProxyEnv } from './functions/api/ai-proxy'

/**
 * dev/preview 서버에 Cloudflare Pages Function(/api/ai-proxy)과 같은 핸들러를 붙인다.
 * 키는 .env.local 의 GEMINI_API_KEY(VITE_ 접두사 없음 → 번들 미포함)에서만 읽는다.
 * 배포에서는 Cloudflare 가 functions/ 디렉터리를 직접 서빙하므로 이 플러그인은 관여하지 않는다.
 */
function aiProxyDev(env: AiProxyEnv): Plugin {
  const handler = async (req: IncomingMessage & { originalUrl?: string }, res: ServerResponse) => {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v)
      else if (Array.isArray(v)) headers.set(k, v.join(', '))
    }
    const url = `http://${req.headers.host ?? 'localhost'}${req.originalUrl ?? req.url ?? '/'}`
    const method = req.method ?? 'GET'
    const body = method === 'GET' || method === 'HEAD' || chunks.length === 0 ? undefined : Buffer.concat(chunks)
    const out = await handleAiProxy(new Request(url, { method, headers, body }), env)
    res.statusCode = out.status
    out.headers.forEach((v, k) => res.setHeader(k, v))
    res.end(Buffer.from(await out.arrayBuffer()))
  }
  return {
    name: 'ai-proxy-dev',
    configureServer(server) { server.middlewares.use('/api/ai-proxy', handler) },
    configurePreviewServer(server) { server.middlewares.use('/api/ai-proxy', handler) },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const aiEnv: AiProxyEnv = {
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    ALLOWED_ORIGINS: env.ALLOWED_ORIGINS,
    GEMINI_ALLOWED_MODELS: env.GEMINI_ALLOWED_MODELS,
    RATE_LIMIT_PER_MIN: env.RATE_LIMIT_PER_MIN,
    GLOBAL_LIMIT_PER_MIN: env.GLOBAL_LIMIT_PER_MIN,
  }
  return {
    plugins: [
      react(),
      aiProxyDev(aiEnv),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.ico', 'favicon-32.png', 'favicon-16.png', 'apple-touch-icon.png', 'logo-light.jpg', 'logo-dark.jpg', 'campus-map.jpg'],
        manifest: {
          name: '수원대학교 시설관리',
          short_name: '수원대 시설',
          description: '사진 한 장으로 끝나는 캠퍼스 시설 신고 — AI 분류·중복 감지·실시간 처리 알림',
          lang: 'ko',
          start_url: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#003670',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: '사진으로 신고', short_name: '신고', url: '/user?quick=report', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          // API 호출은 서비스 워커가 가로채지 않도록 제외 (프록시 응답을 캐시하거나 index.html 로 돌려주면 안 됨)
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
      }),
    ],
  }
})
