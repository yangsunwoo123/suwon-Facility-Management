-- 수원대 시설관리 앱 · 2학기 백엔드 스키마
-- Supabase 대시보드 → SQL Editor 에 전체 붙여넣고 Run. (여러 번 실행해도 안전)
--
-- 설계 메모
--  · 프론트의 모든 컬렉션(reports / announcements / sports_apps / penalties / suspensions /
--    maintenance_reports)을 하나의 documents 테이블(jsonb)에 저장한다.
--    1학기 화면 코드를 그대로 쓰기 위한 "문서 저장소" 방식이며, Realtime 구독도 테이블 하나면 된다.
--
-- ▶ 보안 메모 (데모 범위에서 의도적으로 수용한 위험)
--  · 앱은 로그인(auth)을 쓰지 않고 anon 키로 읽고 쓴다. anon 키는 브라우저 번들에 공개되므로
--    누구나 Supabase REST 로 documents 를 읽기·쓰기·삭제할 수 있다 = "공개 게시판" 수준의 보호.
--    따라서 실명·연락처 등 민감한 실데이터를 넣지 말 것 (데모 계정·시드 데이터만 사용).
--  · 아래 CHECK 제약으로 할 수 있는 최소 방어는 해 둔다:
--      - collection 이름 allowlist, id 길이 제한, data 는 반드시 JSON 객체, 문서 1건 크기 상한
--      - Storage 버킷은 이미지 MIME + 5 MB 로 제한
--  · 실서비스 전환 시 할 일:
--      1. Supabase Auth 도입 → 정책을 auth.uid() / 역할(claim) 기준으로 좁힌다
--         (예: reports 는 작성자만 update, announcements 는 관리자만 insert/delete).
--      2. delete 정책 제거 또는 관리자 전용으로 변경 (현재는 DevApp "데이터 초기화" 때문에 anon 삭제 허용).
--      3. 대시보드 → Settings → API 에서 요청 속도 제한(rate limit) 및 project-level 보호 설정.

create table if not exists public.documents (
  collection  text        not null,
  id          text        not null,
  data        jsonb       not null,
  updated_at  timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists documents_collection_idx on public.documents (collection);
create index if not exists documents_updated_idx    on public.documents (updated_at desc);

-- 제약: 컬렉션 allowlist · id 길이 · JSON 객체 · 문서 크기 (사진 data URL 폴백을 고려해 2 MB)
alter table public.documents drop constraint if exists documents_collection_allowed;
alter table public.documents add constraint documents_collection_allowed
  check (collection in ('reports', 'announcements', 'sports_apps', 'penalties', 'suspensions', 'maintenance_reports'));

alter table public.documents drop constraint if exists documents_id_len;
alter table public.documents add constraint documents_id_len
  check (char_length(id) between 1 and 64);

alter table public.documents drop constraint if exists documents_data_object;
alter table public.documents add constraint documents_data_object
  check (jsonb_typeof(data) = 'object');

alter table public.documents drop constraint if exists documents_data_size;
alter table public.documents add constraint documents_data_size
  check (pg_column_size(data) <= 2 * 1024 * 1024);

-- updated_at 은 클라이언트 값 대신 서버 시각으로 고정
create or replace function public.documents_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists documents_touch_updated_at on public.documents;
create trigger documents_touch_updated_at
  before insert or update on public.documents
  for each row execute function public.documents_touch_updated_at();

alter table public.documents enable row level security;

-- 정책: 데모용 anon 전체 허용 (위 보안 메모 참고). 실명 로그인 도입 시 auth.uid() 기준으로 좁힐 것.
drop policy if exists "demo read"   on public.documents;
drop policy if exists "demo insert" on public.documents;
drop policy if exists "demo update" on public.documents;
drop policy if exists "demo delete" on public.documents;
create policy "demo read"   on public.documents for select to anon, authenticated using (true);
create policy "demo insert" on public.documents for insert to anon, authenticated with check (true);
create policy "demo update" on public.documents for update to anon, authenticated using (true) with check (true);
create policy "demo delete" on public.documents for delete to anon, authenticated using (true);

-- Realtime: 변경 사항을 모든 접속 기기에 전파
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'documents'
  ) then
    alter publication supabase_realtime add table public.documents;
  end if;
end $$;

-- 신고 사진 버킷 (공개 읽기). 이미지 MIME 만, 1파일 5 MB 상한
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', true, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 파일명은 앱이 만드는 `<reportId>.<jpg|png>` 형식만 허용 (하위 폴더·임의 확장자 차단). 삭제 정책 없음.
drop policy if exists "report images public read" on storage.objects;
drop policy if exists "report images anon upload" on storage.objects;
drop policy if exists "report images anon update" on storage.objects;
create policy "report images public read" on storage.objects
  for select using (bucket_id = 'report-images');
create policy "report images anon upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'report-images' and name ~ '^[A-Za-z0-9_-]{1,64}\.(jpg|jpeg|png|webp)$');
create policy "report images anon update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'report-images')
  with check (bucket_id = 'report-images' and name ~ '^[A-Za-z0-9_-]{1,64}\.(jpg|jpeg|png|webp)$');
