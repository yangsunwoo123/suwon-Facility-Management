import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'logo-light.jpg', 'logo-dark.jpg', 'campus-map.jpg'],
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
          { src: '/og-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/og-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: '사진으로 신고', short_name: '신고', url: '/user?quick=report', icons: [{ src: '/og-icon-512.png', sizes: '512x512' }] },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
})
