/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'Apple SD Gothic Neo', 'Noto Sans KR', 'sans-serif'],
      },
      colors: {
        // 브랜드 (수원대 네이비)
        suwon: {
          navy: '#003670',
          'navy-dark': '#002550',
          'navy-light': '#004a99',
          yellow: '#E9B800',
          'yellow-dark': '#c9a000',
          'yellow-light': '#f5cc33',
        },
        brand: {
          50: '#eef4ff', 100: '#d9e6ff', 200: '#b7cdff', 300: '#86a9ff', 400: '#4f7bff',
          500: '#1a56db', 600: '#1241b8', 700: '#0d3193', 800: '#0a2670', 900: '#003670',
        },
        // 역할별 포인트 컬러 (랜딩·로그인·헤더에서 사용)
        role: {
          user: '#1a56db',
          mid: '#7c3aed',
          admin: '#0f9d58',
          dev: '#0f172a',
        },
        // AI 기능 전용 포인트 (바이올렛 → 블루 그라디언트의 두 끝)
        ai: { from: '#6d28d9', to: '#2563eb', soft: '#f3f0ff', ink: '#4c1d95' },
        ink: { DEFAULT: '#0f172a', 2: '#334155', 3: '#64748b', 4: '#94a3b8' },
        // 2026 리디자인: 캔버스는 아주 연한 블루그레이, 카드는 보더 대신 그림자로 떠 보이게
        surface: { DEFAULT: '#ffffff', 2: '#f5f7fb', 3: '#eceff5' },
        line: { DEFAULT: '#e8ecf3', strong: '#cfd6e2' },
        ok: '#16a34a', warn: '#d97706', danger: '#dc2626', info: '#2563eb',
      },
      borderRadius: {
        xl2: '24px', xl3: '32px', xl4: '40px',
      },
      boxShadow: {
        // 여러 겹의 아주 연한 그림자 — 보더 없는 카드가 캔버스 위에 살짝 떠 보이게
        card: '0 1px 2px rgba(15,23,42,0.03), 0 4px 14px -6px rgba(15,23,42,0.08), 0 16px 40px -24px rgba(15,23,42,0.12)',
        float: '0 18px 48px -16px rgba(15,23,42,0.28), 0 4px 12px -6px rgba(15,23,42,0.12)',
        dock: '0 12px 40px -12px rgba(15,23,42,0.28), 0 0 0 1px rgba(15,23,42,0.04)',
        nav: '0 -8px 24px -16px rgba(15,23,42,0.25)',
        ring: '0 0 0 4px rgba(26,86,219,0.14)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.35)',
        glow: '0 0 0 1px rgba(255,255,255,0.08), 0 24px 60px -20px rgba(99,102,241,0.55)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(12px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        'fade-in': { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        'slide-up': { '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'translateY(0)' } },
        pop: { '0%': { opacity: 0, transform: 'scale(.92)' }, '100%': { opacity: 1, transform: 'scale(1)' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        'pulse-ring': { '0%': { transform: 'scale(1)', opacity: 0.6 }, '100%': { transform: 'scale(1.9)', opacity: 0 } },
        'scan': { '0%': { top: '0%' }, '50%': { top: '100%' }, '100%': { top: '0%' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        drift: { '0%': { transform: 'translate3d(0,0,0) scale(1)' }, '50%': { transform: 'translate3d(24px,-18px,0) scale(1.08)' }, '100%': { transform: 'translate3d(0,0,0) scale(1)' } },
        aurora: { '0%': { backgroundPosition: '0% 0%' }, '100%': { backgroundPosition: '100% 100%' } },
        morph: {
          '0%': { borderRadius: '62% 38% 46% 54% / 60% 40% 60% 40%' },
          '50%': { borderRadius: '40% 60% 58% 42% / 45% 55% 45% 55%' },
          '100%': { borderRadius: '55% 45% 40% 60% / 60% 42% 58% 40%' },
        },
      },
      animation: {
        'fade-up': 'fade-up .45s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'slide-up': 'slide-up .36s cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop .3s cubic-bezier(.2,.8,.2,1) both',
        shimmer: 'shimmer 1.4s linear infinite',
        'pulse-ring': 'pulse-ring 1.6s ease-out infinite',
        scan: 'scan 2.2s ease-in-out infinite',
        float: 'float 4s ease-in-out infinite',
        drift: 'drift 14s ease-in-out infinite',
        aurora: 'aurora 18s ease-in-out infinite alternate',
        morph: 'morph 12s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
}
