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
supabase/ schema.sql · functions/ai-proxy/index.ts (Gemini 프록시 Edge Function)
```

## 데이터 흐름
- `store.ts`: localStorage 우선 + Supabase write-through. 컬렉션 reports/announcements/sports_apps/penalties/suspensions/maintenance_reports.
  구독은 `onStoreChange(cb, [collections])`, 연결 상태는 `getSyncState/onSyncStateChange`(SyncDot).
- Supabase 미설정(`VITE_SUPABASE_URL` 비어 있음) → 기기 단독 모드. 설정 시 `documents` 테이블(collection/id/data jsonb) + Realtime, 사진은 Storage 버킷 `report-images`.
- AI: Edge Function `ai-proxy`(권장) → `VITE_GEMINI_API_KEY` 직접 호출(데모 전용) → 오프라인 규칙 기반 폴백. 모든 AI 기능은 키 없이도 동작해야 함.
- 알림: 사용자 앱은 내 신고 상태 변경, 관리자/중간관리자 앱은 범위 내 새 신고 → `notify()`.

## 워크플로
사용자 신고(midStatus `검토중`; 일반관리팀은 자동 `1차승인`) → 중간관리자 1차승인/반려(반려 시 status `보류`) → 관리자 접수됨→처리중→완료(+보류).
부서: env(A~F 구역, 환경관리팀) / elec / fire / general. 관리자 범위 계산은 `admin/accounts.ts`의 `scopeReports`.

## 디자인 토큰 (tailwind.config.js / index.css) — 2026-12-08 "Plain Campus" (AI 티 제거 패스)
근거: 사용자가 가져온 아무튼PM "AI 티 없애기" 체크리스트(이모지 아이콘 금지 · 한글 페이지에 영어 대문자 소제목 금지 · 사진 대신 장식 그라데이션/블롭 금지 · 크림+테라코타 기본값 금지 · 똑같은 회색 그림자 카드 3개 나열/카드 속 카드 금지 · 작은 글씨 대비 4.5:1 · 제목 레벨 순서 · 지어낸 숫자/후기 금지). 서드파티 스킬(frontend-design 등)은 설치하지 않고 규칙만 직접 적용.
- 색: 랜딩은 흰 배경(`body.landing-canvas`), 강조는 네이비 `#003670` 단색 + 학교 노랑 형광펜 `.hl`(h1 키워드 한 곳만). 역할 색 user `#1a56db` · mid `#7c3aed`(히어로 `#6d28d9`) · admin `#0f9d58` · dev `#0f172a`는 헤더 단색과 작은 점/텍스트로만. AI 색은 `--ai-from #5b21b6` 단색(`.ai-gradient/.ai-mesh/.ai-text`는 이름만 남고 단색). 텍스트 `ink-3 #5b6b80`(5.6:1) · `ink-4 #6f7d91`(4.6:1) — 작은 글씨 대비 보장.
- 면: 그림자 대신 1px `border-line`(`#e4e7ec`, strong `#cfd4dc`). `.card`는 흰 바탕 + 보더, `shadow-card`는 거의 없음. 글라스·블러·블롭·메시·grain·`.aurora-text` 전부 삭제. 레거시 클래스는 호환용으로만 유지하되 단색: `.aurora`(=`--aurora-a` 단색 헤더, 인라인 변수로 역할 색 주입) · `.sheen`(no-op) · `.rounded-leaf/-r`(18px) · `.glass`(흰 96%) · `.glass-dark`(`#0f172a`) · `.glass-dock`(흰 + 1px 라인).
- 타이포: `.display-xl` weight 700, 자간 -0.03em(랜딩 h1 40→72px, 홈 인사 32px, 로그인 34px), `.display` 섹션 제목. 영어 대문자 eyebrow/알약 라벨 금지 — 섹션은 한글 제목 + 한 줄 설명만.
- 레이아웃: `.app-container` 폰(<768px)은 전체 폭, 데스크톱은 `#e6e9ee` 캔버스 위 412px 프레임(36px 라운드, 1px 링). 랜딩 기능 목록은 카드가 아니라 보더로 나눈 행(`grid md:grid-cols-[240px_1fr] lg:…_300px]` + 사진), 역할은 점·제목·설명·`>` 한 줄 행, 워크플로는 `border-t-2` 역할 색 3열. 사진 스트립은 폰에서 가로 스크롤(`scroll-pl-4`로 첫 장 여백 유지).
- 모션: `.press`(scale .96)와 `fade-up`·`pop`·`float`·`scan`·`pulse-ring`만. `drift/aurora/morph` 제거.
- 콘텐츠 규칙: 숫자는 데이터에서만(`BUILDINGS/ZONES/DEPARTMENTS.length`), "10초"류 추정 수치·후기·별점 금지. 이모지 아이콘 금지(lucide만). 실제 캠퍼스 사진은 `public/photos/*.webp`(2025-11 촬영, 1000px, EXIF 제거) + 캡션은 사진에 보이는 것만. 버튼은 전부 pill, 입력은 채움형(`bg-surface-3` → 포커스 흰 배경 + `shadow-ring`). 터치 44px 이상, `alert/confirm` 금지(Sheet + toast). 독이 떠 있으므로 스크롤 영역 `pb-28` 이상. Tailwind 불투명도는 기본 스케일만(`bg-white/[.96]`). 다크 모드 미지원. 앱 안에 팀명 문자열 금지(푸터 "University of Suwon"), 영어 라벨 최소화.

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
- Gemini API 키는 Edge Function secret `GEMINI_API_KEY` 또는 로컬 `.env.local`(`VITE_GEMINI_API_KEY`)에만. Cloudflare 환경변수에 절대 넣지 않음.
- `.gitignore`: `*.local`, `.env`, `.env.*`(`.env.example` 제외), `.claude/`.
- 2026-11-12 보안 점검 반영: `ai-proxy`는 모델 allowlist·CORS origin allowlist(`ALLOWED_ORIGINS` secret)·본문/이미지 크기 상한·IP별 속도 제한·anon 키 헤더 검사·오류 본문 미노출. 키는 `x-goog-api-key` 헤더로만 전송(URL 쿼리 금지). 클라우드에서 온 문자열을 `document.write`/`innerHTML`/`srcDoc`에 넣을 땐 반드시 `esc()`(`utils/docTemplates.ts`) 사용, 미리보기 iframe은 `sandbox=""`. `schema.sql`은 CHECK 제약·버킷 크기/MIME 제한 포함(재실행 가능). 데모 계정 하드코딩·자동 로그인 평문 저장·anon 전체 RLS는 데모용으로 의도적 유지 → 실서비스 전환 시 Supabase Auth + 역할 기반 RLS.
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
