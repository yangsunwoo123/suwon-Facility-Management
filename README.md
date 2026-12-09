# 수원대학교 시설관리 — 사진 한 장으로 끝나는 캠퍼스 시설 신고

학생·교직원이 고장 난 시설을 **사진 한 장**으로 신고하면 Gemini가 제목·설명·분류·담당부서·긴급도를 자동으로 채우고,
같은 건물의 비슷한 신고는 하나로 합치고, 중간관리자 1차 승인 → 관리자 처리까지의 진행 상황을 실시간으로 알려 주는
PWA입니다. 1학기(해커톤)에 만든 신고·체육시설 대관 흐름 위에, 2학기 **AI 챌린저**에서 AI·실시간 동기화·예방정비 기능을 얹었습니다.
팀 고조선 · React 19 + Vite + TypeScript + Tailwind, 백엔드는 Supabase(Postgres + Realtime + Edge Function), AI는 Gemini 2.5 Flash.

## 기능

| 구분 | 기능 |
|---|---|
| **1학기** | 시설 이상 신고(사진·위치·카테고리) · 캠퍼스 지도 구역 마커 · 구역/부서별 관리자 큐(환경관리팀 6구역 / 전기팀 / 소방팀 / 일반관리팀) · 중간관리자 1차 승인 + 공문·시설보수신청서 생성 · 체육시설 대관 신청/승인/반납 · 이용자 제재 · 공지 |
| **2학기 (AI 챌린저)** | ① **AI 사진 신고** — 사진 1장으로 신고서 자동 작성(신뢰도·위험요소 표시) ② **중복 신고 감지** — 접수 전 유사 신고 탐색, "저도 겪었어요"로 합치기 ③ **QR · GPS 위치 입력** — 스티커 스캔 시 건물·층·위치 자동 입력, 스티커 없는 곳은 GPS로 가까운 건물 추천 ④ **실시간 처리 알림** — Supabase Realtime 동기화 + PWA 알림 ⑤ **위험도 히트맵 + AI 주간 예방정비 리포트** ⑥ AI 공문 초안 · PWA 설치 · 시스템 콘솔 |

## 라우트와 계정

| 경로 | 앱 | 아이디 | 비밀번호 |
|---|---|---|---|
| `/` | 랜딩 페이지 | — | — |
| `/user` | 학생·교직원 | `user1` ~ `user5` | `1234` |
| `/midadmin` | 중간관리자 (구역 1~6) | `mid_1` ~ `mid_6` | `1234` |
| `/admin` | 관리자 — 통합 | `admin` | `1234` 또는 `admin` |
| `/admin` | 관리자 — 환경관리팀 구역 1~6 | `mgr_1` ~ `mgr_6` | `1234` 또는 `admin` |
| `/admin` | 관리자 — 전기팀 / 소방팀 / 일반관리팀 | `elec_mgr` / `fire_mgr` / `general_mgr` | `1234` 또는 `admin` |
| `/admin` | 관리자 — 시설 대관팀 | `rental` | `1234` 또는 `admin` |
| `/dev` | 시스템 콘솔 | `dev` 또는 `developer` | `1234` |

체육시설 대관 참가자 명단에 입력하는 학번: `sw2024001` ~ `sw2024005`.
`/facility`(1학기 강의실 대관)는 제거되어 `/user`로 리다이렉트됩니다.

## 로컬 실행

```bash
npm i
npm run dev        # http://localhost:5173
```

환경변수가 없어도 실행됩니다. 이때 데이터는 브라우저 localStorage에만 저장되고 AI는 규칙 기반 추정(offline-heuristic)으로 동작합니다.

## 환경변수 (`.env.example` → `.env.local`)

| 변수 | 필수 | 설명 |
|---|---|---|
| `VITE_SUPABASE_URL` | 선택 | Supabase 프로젝트 URL. 비우면 localStorage 단독 모드 |
| `VITE_SUPABASE_ANON_KEY` | 선택 | Supabase anon 키 |
| `GEMINI_API_KEY` | AI 사용 시 | 서버 키(VITE_ 없음 → 번들 미포함). 로컬은 `.env.local`, 배포는 Cloudflare Pages Secret |
| `VITE_AI_PROXY_URL` | 선택 | AI 프록시 주소. 비우면 Supabase URL 이 있을 때 `${VITE_SUPABASE_URL}/functions/v1/ai-proxy`, 없으면 같은 origin 의 `/api/ai-proxy` |
| `VITE_GEMINI_API_KEY` | 비상용 | 프록시 없이 브라우저에서 Gemini 직접 호출. **번들에 노출되므로 배포 환경변수에는 넣지 말 것** |
| `VITE_GEMINI_MODEL` | 선택 | 생성 모델 (기본 `gemini-2.5-flash`) |

AI 연결 모드(`edge` / `direct` / `off`)와 동기화 상태는 `/dev` → 현황 탭에서 확인할 수 있습니다.

## AI 프록시 (Cloudflare Pages Functions, 기본)

`functions/api/ai-proxy.ts` 가 배포 사이트의 `/api/ai-proxy` 로 서빙되고, 브라우저는 이 주소로만 Gemini 를 호출합니다. 키는 서버에만 있습니다.

1. Cloudflare → **Workers & Pages → 프로젝트 → Settings → Variables and Secrets → Add**
   이름 `GEMINI_API_KEY`, 값에 Gemini 키, **Encrypt(Secret)** 선택, Production 과 Preview 모두 저장.
2. `main` 에 push 하면 자동 재배포됩니다. (Secret 을 나중에 추가했다면 Deployments 에서 Retry deployment 한 번)
3. 로컬은 `.env.local` 에 같은 이름 `GEMINI_API_KEY=...` 을 넣으면 `npm run dev` / `npm run preview` 가 같은 핸들러를 `/api/ai-proxy` 에 붙입니다.
4. 확인: `/dev` → 현황 → AI 연결이 "서버 프록시"이고 사진 신고가 AI 결과를 돌려주면 끝. 키가 없으면 503 → 앱은 규칙 기반 폴백으로 동작합니다.

`public/_routes.json` 이 함수 호출을 `/api/*` 로 한정하므로 정적 자산은 함수를 거치지 않습니다.

## 백엔드 설정 (Supabase, 선택)

1. [Supabase](https://supabase.com)에서 새 프로젝트를 만들고 **Project Settings → API**에서 URL과 anon 키를 복사합니다.
2. **SQL Editor**에 `supabase/schema.sql` 전체를 붙여 넣고 실행합니다. (`documents` 테이블 + RLS 데모 정책 + Realtime 발행 + `report-images` 스토리지)
3. (Cloudflare 프록시 대신 Supabase Edge Function 으로 AI 를 돌릴 때만) Gemini 키를 Edge Function 시크릿으로 등록합니다. Supabase URL 이 설정되면 앱은 이 프록시를 우선 사용합니다.
   ```bash
   supabase login && supabase link --project-ref <project-ref>
   supabase secrets set GEMINI_API_KEY=<your-gemini-key>
   # 커스텀 도메인을 쓰면 허용 origin 도 등록 (기본값: suwon-facility-management.pages.dev + localhost)
   supabase secrets set ALLOWED_ORIGINS=https://<배포 도메인>,http://localhost:5173
   ```
4. AI 프록시를 배포합니다. (anon 키로 호출하므로 JWT 검증은 끕니다)
   ```bash
   supabase functions deploy ai-proxy --no-verify-jwt
   ```
5. 배포(Cloudflare Pages) → **Settings → Environment variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`(필요 시 `VITE_GEMINI_MODEL`)를 추가하고 다시 빌드합니다. `main` 브랜치 push 시 자동 배포, 빌드 명령 `npm run build`, 출력 `dist`.

## QR 스티커 인쇄

관리자 앱(`/admin`) → **더보기 → QR 스티커**에서 건물·층별 QR 스티커를 생성해 인쇄합니다.
스티커의 QR은 `https://<배포 도메인>/user?b=<buildingId>&f=<층>&loc=<위치>` 형식이며(`src/utils/qr.ts`),
스캔하면 `/user`가 열리면서 건물·층·구역이 신고 폼에 자동 입력됩니다. 배포 도메인이 바뀌면 스티커를 다시 인쇄해야 합니다.

## GPS 건물 추천

QR 없이 신고할 때 위치 필드의 **내 위치로 가까운 건물 찾기**를 누르면 브라우저 Geolocation으로 가장 가까운 건물 3개를 추천합니다(`src/lib/geolocate.ts`, `src/data/geo.ts`).
건물 좌표는 OpenStreetMap 건물 중심값이며, `approx: true`로 표시된 4곳(체육관·벨칸토홀·야외시설·아마란스홀)은 추정값이라 현장에서 확인 후 수정하세요.
HTTPS(또는 localhost)에서만 동작하고, 실내 GPS는 오차가 커서 "추천"으로만 쓰며 층·상세 위치는 직접 입력합니다. 권한이 거부되면 기존 건물 선택기로 그대로 진행됩니다.

## 폴더 구조

```
suwon-facility-app/
├── public/                 # 로고·캠퍼스 지도·OG 이미지·PWA 아이콘
├── supabase/
│   ├── schema.sql          # documents 테이블 · RLS · Realtime · Storage
│   └── functions/ai-proxy/ # Gemini 프록시 Edge Function (Supabase 를 쓸 때의 대안)
└── src/
    ├── App.tsx             # 라우터 (/, /user, /midadmin, /admin, /dev)
    ├── apps/
    │   ├── LandingPage.tsx + landing/   # 랜딩 (히어로·기능·처리 흐름·역할별 앱·데모 계정)
    │   ├── UserApp.tsx                  # 학생·교직원 (AI 사진 신고 · QR · 중복 감지 · 알림)
    │   ├── SportsBookingApp.tsx         # 체육시설 대관 (UserApp 내부)
    │   ├── MiddleAdminApp.tsx           # 중간관리자 1차 승인 · 공문
    │   ├── AdminApp.tsx                 # 관리자 처리 · 히트맵 · 주간 리포트 · QR 스티커
    │   └── DevApp.tsx + dev/            # 시스템 콘솔 (현황 · 데이터 · 공지 · 대관)
    ├── ai/                 # gemini.ts(클라이언트) · analyzePhoto · duplicates · risk · weeklyReport · gongmun
    ├── components/
    │   ├── ui/             # 디자인 시스템 (Button, Card, Badge, Sheet, TopBar, StatTile …)
    │   ├── PortalLogin.tsx # 공통 로그인 (역할별 테마 · 아이디 저장 · 자동 로그인 · 데모 계정)
    │   └── SuwonLogo.tsx
    ├── data/               # types · campus(건물/구역/부서) · mockData · sportsData · store(로컬 우선 + 클라우드 동기화)
    ├── lib/                # supabase 클라이언트 · notify(토스트/OS 알림)
    └── index.css           # 토큰 · 유틸리티(.press .ai-gradient .app-container …)
```

© 2026 University of Suwon · Team 고조선 · AI 챌린저
