/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'Apple SD Gothic Neo', 'Noto Sans KR', 'sans-serif'],
        // 제목용 한글 명조(함렛) — 공문·대학 발행물의 목소리. 랜딩 h1/h2, 홈 인사, 로그인 제목
        display: ['Hahmlet', 'Noto Serif KR', 'Apple Myungjo', 'Batang', 'serif'],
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
        ai: { from: '#5b21b6', to: '#5b21b6', soft: '#f3f0ff', ink: '#4c1d95' },
        ink: { DEFAULT: '#0f172a', 2: '#334155', 3: '#5b6b80', 4: '#6f7d91' },
        // 2026-12 리디자인: 단색 면 + 1px 선. 카드는 보더로 구분, 그림자는 최소
        surface: { DEFAULT: '#ffffff', 2: '#f5f6f8', 3: '#eceef2' },
        line: { DEFAULT: '#dde3ea', strong: '#c9d1dc' },
        ok: '#16a34a', warn: '#d97706', danger: '#dc2626', info: '#2563eb',
      },
      borderRadius: {
        xl2: '24px', xl3: '32px', xl4: '40px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04)',
        float: '0 18px 48px -16px rgba(15,23,42,0.28), 0 4px 12px -6px rgba(15,23,42,0.12)',
        dock: '0 12px 40px -12px rgba(15,23,42,0.28), 0 0 0 1px rgba(15,23,42,0.04)',
        nav: '0 -8px 24px -16px rgba(15,23,42,0.25)',
        ring: '0 0 0 4px rgba(26,86,219,0.14)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.35)',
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
      },
    },
  },
  plugins: [],
}
