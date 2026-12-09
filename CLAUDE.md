# 수원대학교 교내 시설관리 앱 — CLAUDE.md

## 개요
수원대 교내 시설 이상 신고·처리 서비스. 1학기 해커톤 결과물을 2학기 AI 챌린저용으로 전면 리빌드함(2026-11, 브랜치 `semester2-ai`).
핵심: 사진 1장 AI 신고(Gemini) · 중복 신고 감지 · QR 현장 신고 + GPS 건물 추천 · Supabase 실시간 동기화 + 알림 · 위험도 히트맵 · AI 주간 예방정비 리포트 · AI 공문 초안 · 체육시설 대관.
2026-11-12 "문서 작성 전면 AI화": 모든 글쓰기 칸(반려 사유·답변·완료 메모·공지·보수신청서·대관 신청·제재 사유·점검 브리핑)에 AI 초안 버튼, 종이 신고서/대관 신청서/참가자 명단 사진 → 필드 자동 입력, 반납 사진 AI 점검. 규칙: AI 미연결이면 템플릿 폴백(초안류) 또는 안내 토스트(사진 읽기류), 초안은 항상 편집 가능 + `DraftMark`로 출처 표시.

- 개발: `npm run dev` → http://localhost:5173 · 검증: `npm run build`(tsc -b + vite) / `npm run lint`
- 배포: Cloudflare Pages ← GitHub `yangsunwoo123/suwon-Facility-Management` `main` (빌드 `npm run build`, 출력 `dist`)
- 리포트/기획안: Claude Doc (경로·링크는 메모리 참고)

## 기술 스택
Vite 8 · React 19 · TypeScript ~6(strict, `verbatimModuleSyntax` → 타입은 `import type`) · Tailwind 3.4 · React Router 7 · lucide-react 1.x · `@supabase/supabase-js` · `qrcode` · `vite-plugin-pwa`(autoUpdate, 바로가기 `/user?quick=report`).

## 라우팅
```
/          LandingPage
/user      UserApp  (학생·교직원, 체육시설 대관 SportsBookingApp 포함)
/midadmin  MiddleAdminApp (구역 중간관리자, 1차 승인/반려)
/admin     AdminApp  (환경관리팀/전기/소방/일반/대관팀)
/dev       DevApp    (시스템 콘솔)
/facility  → /user 로 리다이렉트 (1학기 강의실 대관은 체육 대관과 중복이라 제거)
*          → /
```

## 디렉토리
```
src/
  App.tsx                 라우트 + <ToastHost/> + initStore()
  apps/
    LandingPage.tsx + landing/   (data, Reveal, PhoneMock, DemoAccounts)
    UserApp.tsx + user/          (HomeScreen, AiReportFlow, ManualReportForm, MyReportsScreen,
                                  ReportDetailScreen, MapScreen, NoticesScreen, components, utils)
    SportsBookingApp.tsx         체육시설 대관 (사용자 앱 내부 화면)
    MiddleAdminApp.tsx + midadmin/ (MidScreens, shared)
    AdminApp.tsx + admin/        (accounts, utils, shared, AdminShell, Dashboard, ReportList,
                                  ReportDetail, DocView, Heatmap, WeeklyReport, QrStickers, More, Rental)
    DevApp.tsx + dev/            (OverviewTab, DataTab, NoticesTab, RentalsTab, useStoreTick)
  components/
    PortalLogin.tsx (appType user|mid|admin|dev, demoAccounts) · SuwonLogo.tsx (inverted)
    ui/  Button, Card/SectionTitle, Badge(Status/Priority/MidStatus/Ai), TopBar/IconButton,
         BottomNav, Sheet, ToastHost(toast), StatusTimeline, SyncDot, Primitives(Field, Input,
         Textarea, Segmented, Chip, StatTile, ListRow, EmptyState, Skeleton, Divider)
  data/   types.ts · campus.ts(26개 건물, 6구역, 4부서) · mockData.ts(15건 시드) · sportsData.ts · store.ts
  ai/     gemini.ts(호출 계층) · analyzePhoto · duplicates · risk · weeklyReport · gongmun · index
          drafts.ts(검토 의견·반려/답변/완료 메모·공지·보수신청서·대관 신청·제재 사유·건물 브리핑 초안, 오프라인 템플릿 폴백)
          extractDocument.ts(종이 신고서/대관 신청서/참가자 명단 사진 → 필드 추출, OCR. AI 미연결 시 null)
          inspectReturnPhoto.ts(체육시설 반납 사진 청결·훼손 점검 → 제재 사유 추천)
          공통 UI: admin/shared.tsx `DraftMark`(AI 초안/템플릿 초안 표시 + 다시 작성)
  lib/    supabase.ts · notify.ts (Notification API + 인앱 토스트)
  utils/  qr.ts(URL 파라미터 b/f/loc) · docTemplates.ts(공문/양식 HTML)
  data/geo.ts  건물 위경도(OSM 중심값, approx=추정 4곳) · nearestBuildings / isOnCampus
  lib/geolocate.ts  Geolocation 래퍼(locate/geoPermissionGranted, 한국어 에러) → user/components LocationSuggest
functions/api/ai-proxy.ts  Gemini 프록시 Cloudflare Pages Function → 배포 사이트 `/api/ai-proxy` (키는 Cloudflare Secret `GEMINI_API_KEY`)
                           vite.config.ts 의 aiProxyDev 플러그인이 dev/preview 에서 같은 핸들러를 `/api/ai-proxy` 에 붙임(.env.local 의 GEMINI_API_KEY)
public/_routes.json        Functions 호출을 `/api/*` 로 한정 (정적 자산은 함수 미경유)
supabase/ schema.sql · functions/ai-proxy/index.ts (같은 프록시의 Supabase Edge Function 버전, Supabase 를 쓸 때의 대안)
```

## 데이터 흐름
- `store.ts`: localStorage 우선 + Supabase write-through. 컬렉션 reports/announcements/sports_apps/penalties/suspensions/maintenance_reports.
  구독은 `onStoreChange(cb, [collections])`, 연결 상태는 `getSyncState/onSyncStateChange`(SyncDot).
- Supabase 미설정(`VITE_SUPABASE_URL` 비어 있음) → 기기 단독 모드. 설정 시 `documents` 테이블(collection/id/data jsonb) + Realtime, 사진은 Storage 버킷 `report-images`.
- AI: 서버 프록시(`VITE_AI_PROXY_URL` > Supabase 설정 시 `${VITE_SUPABASE_URL}/functions/v1/ai-proxy` > 기본 같은 origin `/api/ai-proxy` Pages Function) → `VITE_GEMINI_API_KEY` 직접 호출(비상용) → 오프라인 규칙 기반 폴백. 모든 AI 기능은 키 없이도 동작해야 함. 프록시 503(키 미설정)·연결 실패 시 `proxyBroken` 으로 1회 기억 후 폴백.
- 알림: 사용자 앱은 내 신고 상태 변경, 관리자/중간관리자 앱은 범위 내 새 신고 → `notify()`.

## 워크플로
사용자 신고(midStatus `검토중`; 일반관리팀은 자동 `1차승인`) → 중간관리자 1차승인/반려(반려 시 status `보류`) → 관리자 접수됨→처리중→완료(+보류).
부서: env(A~F 구역, 환경관리팀) / elec / fire / general. 관리자 범위 계산은 `admin/accounts.ts`의 `scopeReports`.

## 디자인 토큰 (tailwind.config.js / index.css) — 2026-12-08 "Plain Campus v2" (디자인 스킬 4종 적용)
근거: 2026-12-08 사용자 지시로 서드파티 디자인 스킬 4종을 전역 설치(`C:\Users\sunwo\.claude\skills\` frontend-design · ui-ux-pro-max · design-taste-frontend · impeccable)하고 랜딩을 그 규칙으로 다시 돌림. 이전 "Plain Campus" 체크리스트(이모지 아이콘 금지 · 영어 대문자 소제목 금지 · 장식 그라데이션/블롭 금지 · 크림+테라코타 금지 · 똑같은 회색 그림자 카드 금지 · 작은 글씨 대비 4.5:1 · 제목 레벨 순서 · 지어낸 숫자/후기 금지)은 그대로 유효.
스킬에서 받아 적용한 규칙(랜딩 기준):
- h1은 카테고리를 이름 그대로("수원대학교 / 시설 신고 앱"), 첫 화면에 데이터 기반 사실 한 문장(`BUILDINGS/ZONES/DEPARTMENTS.length`). h1 위 eyebrow/킥커 금지, 제목 한 단어 강조(구 `.hl`) 금지 → `.hl` 삭제.
- 메타 문자열의 띄운 가운뎃점("A · B") 금지, "→" 금지. 한글 복합어 가운뎃점(학생·교직원, QR·GPS)은 유지. 숫자 마커는 진짜 순서(워크플로 3단계)에만.
- 스크롤 페이드인 전면 삭제(`landing/Reveal.tsx` 제거). 모션은 히어로 로드 1회 입장(`.enter` + `--i` 지연 110ms, `.enter-settle`)과 호버 레이어만. 호버 레이어(`@media (hover:hover) and (pointer:fine)`): 버튼 `.step` 1px 상승 + 눌림, 네이비 버튼 `data-navy` → `--navy-deep`, 링크 카드 `.lift` 2px, 사진 `.zoom img` 1.03, 화살표 `.arrow-go svg.arrow` 3px, 밑줄 `.link-draw` 그리기. 바운스 easing 금지(`--spring`은 ease-out-quint로 교체). `prefers-reduced-motion` 존중.
- 이미지 아래 캡션 금지 → 촬영 크레딧은 푸터 한 줄. 히어로는 첫 화면(1440×900)을 혼자 채우고 제품 UI(PhoneMock)가 작업물. 섹션은 화면 1~2장. 좌우 콘텐츠 가장자리 동일(`WRAP = max-w-[1120px] px-4 sm:px-6`).
- 주요 행동 문구 통일: 네비·히어로·클로즈 모두 "신고 앱 열기"(`MAIN_ACTION`). 버튼은 동사+목적어.
- 브라우저 표면 테마: `::selection` 학교 노랑, `caret-color` 네이비, 다크 면 위 `.on-dark :focus-visible` 노랑 아웃라인.
토큰:
- 색: Ink `#0f172a` · Navy `#003670` · Navy-deep `#00264f`(호버) · Paper `#fff` · Mist `#f3f5f8` · Line `#dde3ea`(strong `#c9d1dc`) · Gold `#E9B800`(selection·다크 면 포커스만). 역할 색 user `#1a56db` · mid `#7c3aed`(히어로 `#6d28d9`) · admin `#0f9d58` · dev `#0f172a`는 헤더 단색과 작은 점/텍스트로만. AI 색은 `--ai-from #5b21b6` 단색(제품 안 AI 표시와 중간관리자 역할에만 바이올렛 허용). 텍스트 `ink-3 #5b6b80`(5.6:1) · `ink-4 #6f7d91`(4.6:1).
- 타이포: 디스플레이 Hahmlet(함렛, 한글 세리프, Google Fonts `index.html` 링크, weight 500~700) = `font-display`/`--font-display`; 본문 Pretendard. `.display-xl`(Hahmlet 600, 자간 -0.015em, 행간 1.12; 랜딩 h1 44→64px, 홈 인사·로그인 제목도 사용), `.serif`(랜딩 h2 30→38px). 영어 대문자 eyebrow/알약 라벨 금지, 섹션은 한글 제목 + 한 줄 설명만.
- 면: 그림자 대신 1px `border-line`. `.card`는 흰 바탕 + 보더. 글라스·블러·블롭·메시·grain 전부 없음. 레거시 클래스(`.aurora`·`.sheen`·`.glass*`·`.rounded-leaf`)는 호환용 단색.
- 레이아웃: 랜딩은 흰 배경, 히어로 오른쪽 네이비 패널이 화면 오른쪽 끝까지 블리드(`lg:-right-[max(24px,calc((100vw-1120px)/2+24px))]`). 섹션 순서 히어로 → 처리 흐름(3단계 + `landing/AdminMock.tsx` 관리자 창) → 기능 5행(보더 행 + 사진) → 캠퍼스 사진(큰 사진 + 썸네일 6장 선택) → 역할 행 + 데모 계정 → 클로즈 + 3열 푸터. 그리드는 모바일에서 반드시 `grid-cols-1`(암시적 `auto` 열이 min-content로 넓어져 390px 가로 넘침 났던 버그). `.app-container` 폰(<768px)은 전체 폭, 데스크톱은 `#e6e9ee` 캔버스 위 412px 프레임.
- 콘텐츠 규칙: 숫자는 데이터에서만, 추정 수치·후기·별점 금지. 이모지 아이콘 금지(lucide만). 실제 캠퍼스 사진 `public/photos/*.webp`(2025-11 촬영, 1000px, EXIF 제거). 버튼은 전부 pill, 입력은 채움형(`bg-surface-3` → 포커스 흰 배경 + `shadow-ring`). 터치 44px 이상, `alert/confirm` 금지(Sheet + toast). 독이 떠 있으므로 스크롤 영역 `pb-28` 이상. Tailwind 불투명도는 기본 스케일만. 다크 모드 미지원. 앱 안에 팀명 문자열 금지(푸터 "University of Suwon").
- 검증 도구: UI 바꾼 뒤 `C:/Users/sunwo/.claude/skills/impeccable/scripts/impeccable detect --json --changed`(안티패턴 검사, 현재 0건). 스크린샷은 `npx vite preview --port 4173` + headless chromium CDP(1440·1024·768·390).

## 데모 계정 (코드 기준, 2026-11-07 확인)
| 앱 | 아이디 | 비밀번호 |
|---|---|---|
| /user | user1 ~ user5 | 1234 |
| /midadmin | mid_1 ~ mid_6 | 1234 |
| /admin | admin, mgr_1 ~ mgr_6, elec_mgr, fire_mgr, general_mgr, rental, rental1, rental2 | 1234 또는 admin |
| /dev | dev, developer | 1234 |
| 대관 참가자 학번 | sw2024001 ~ sw2024005 | (없음) |
관리자 로그인 화면 로고 5회 탭 → `/dev`.

## 보안 규칙
- Gemini API 키는 Cloudflare Pages **암호화 Secret** `GEMINI_API_KEY`(Pages Function 이 읽음), Supabase Edge Function secret `GEMINI_API_KEY`, 로컬 `.env.local` 의 `GEMINI_API_KEY`(VITE_ 접두사 없음 → 번들 미포함)에만. `VITE_*` 변수에는 절대 넣지 않음(번들에 노출). 커밋 전 `dist`/저장소에 키 문자열이 없는지 확인. 메모리 파일에도 키를 저장하지 않음.
- `.gitignore`: `*.local`, `.env`, `.env.*`(`.env.example` 제외), `.claude/`.
- 2026-11-12 보안 점검 반영(2026-12-08 Pages Function 으로 이식, 동일 규칙): `ai-proxy`는 모델 allowlist·CORS origin allowlist(`ALLOWED_ORIGINS` secret)·본문/이미지 크기 상한·IP별 속도 제한·anon 키 헤더 검사(Supabase 버전만; Pages Function 은 같은 origin 이라 미요구)·오류 본문 미노출. 키는 `x-goog-api-key` 헤더로만 전송(URL 쿼리 금지). 클라우드에서 온 문자열을 `document.write`/`innerHTML`/`srcDoc`에 넣을 땐 반드시 `esc()`(`utils/docTemplates.ts`) 사용, 미리보기 iframe은 `sandbox=""`. `schema.sql`은 CHECK 제약·버킷 크기/MIME 제한 포함(재실행 가능). 데모 계정 하드코딩·자동 로그인 평문 저장·anon 전체 RLS는 데모용으로 의도적 유지 → 실서비스 전환 시 Supabase Auth + 역할 기반 RLS.
- 체육 대관 제출 검증(`SportsBookingApp.handleSubmit`): 지난 날짜·2시간 초과·최소 인원·참가자 중복·같은 시설/날짜/시간대 겹침(반려·반납완료 제외) 모두 차단.

## 개발 시 주의
1. Hooks는 컴포넌트 최상단. eslint `react-hooks/set-state-in-effect`·`purity` 규칙 통과 필요(효과 안에서 setState 대신 핸들러/구독 콜백 사용).
2. 공유 UI는 `components/ui`에서 가져오고 앱별 보조 컴포넌트는 각 `apps/<app>/` 폴더에 둠.
3. 건물 좌표는 `campus-map.jpg` 기준 %. 수정 시 실제 지도 확인.
4. 커밋/푸시는 사용자가 요청할 때만.

## Skill routing
When the user's request matches an available skill, invoke it via the Skill tool. When in doubt, invoke the skill.
- Product ideas → /office-hours · Strategy → /plan-ceo-review · Architecture → /plan-eng-review
- Design review → /design-consultation, /plan-design-review, /design-review · Full pipeline → /autoplan
- Bugs → /investigate · QA → /qa, /qa-only · Code review → /review · Ship → /ship, /land-and-deploy
- Save/resume context → /context-save, /context-restore
