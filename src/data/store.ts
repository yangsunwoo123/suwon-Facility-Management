/**
 * 데이터 계층 — "로컬 우선 + 클라우드 동기화" 캐시
 *
 * - 모든 읽기/쓰기는 동기식으로 localStorage를 사용한다 (1학기 API 그대로 유지).
 * - VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 있으면:
 *     · 앱 시작 시 Supabase `documents` 테이블에서 받아와 로컬을 덮어쓴다 (클라우드가 원본).
 *     · 쓰기는 로컬 → 즉시 반영, 그 다음 비동기로 Supabase upsert.
 *     · Realtime 구독으로 다른 기기의 변경이 들어오면 로컬에 반영하고 'storage' 이벤트를 발화한다.
 * - 화면 코드는 `window.addEventListener('storage', …)` 또는 `onStoreChange()` 만 알면 된다.
 */
import { MOCK_REPORTS } from './mockData';
import { MOCK_SPORTS_APPLICATIONS } from './sportsData';
import { getSupabase, isCloudEnabled } from '../lib/supabase';
import type {
  IssueReport, Announcement, SportsApplication, Penalty, MaintenanceReport,
} from './types';

export { isCloudEnabled };

// ── 컬렉션 정의 ────────────────────────────────────────────────────
export type Collection =
  | 'reports' | 'announcements' | 'sports_apps' | 'penalties' | 'suspensions' | 'maintenance_reports';

export const STORAGE_KEYS: Record<Collection, string> = {
  reports: 'suwon_reports',
  announcements: 'suwon_announcements',
  sports_apps: 'suwon_sports_apps',
  penalties: 'suwon_penalties',
  suspensions: 'suwon_suspensions',
  maintenance_reports: 'suwon_maintenance_reports',
};

const ALL_KEYS = new Set(Object.values(STORAGE_KEYS));
const MAP_ROW_ID = '__map__'; // suspensions 처럼 객체(맵) 형태인 컬렉션은 한 행에 저장

// ── 로컬 I/O ──────────────────────────────────────────────────────
function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    // 최소 형태 검증: 리스트 컬렉션은 배열, 맵 컬렉션은 객체여야 한다 (손상/조작된 값은 폴백)
    if (Array.isArray(fallback) ? !Array.isArray(parsed) : (typeof parsed !== 'object' || parsed === null)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

/** 클라우드에서 온 문서가 "id 문자열을 가진 객체"인지 확인. 그 외 값은 버린다 */
function isDoc(v: unknown): v is { id: string } {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && typeof (v as { id?: unknown }).id === 'string';
}

function writeLocal(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
  // storage 이벤트는 다른 탭에서만 발화하므로 같은 탭을 위해 수동 dispatch
  window.dispatchEvent(new StorageEvent('storage', { key }));
}

/** 스토어 변경 구독 헬퍼. 반환값은 해제 함수. */
export function onStoreChange(cb: (key: string | null) => void, keys?: Collection[]): () => void {
  const watch = keys ? new Set(keys.map(k => STORAGE_KEYS[k])) : ALL_KEYS;
  const handler = (e: StorageEvent) => {
    if (e.key === null || watch.has(e.key)) cb(e.key);
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

// ── 클라우드 동기화 ───────────────────────────────────────────────
type SyncState = 'local' | 'connecting' | 'live' | 'error';
let syncState: SyncState = 'local';
const syncListeners = new Set<(s: SyncState) => void>();

export function getSyncState(): SyncState { return syncState; }
export function onSyncStateChange(cb: (s: SyncState) => void): () => void {
  syncListeners.add(cb);
  return () => { syncListeners.delete(cb); };
}
function setSyncState(s: SyncState) {
  syncState = s;
  syncListeners.forEach(cb => cb(s));
}

interface DocRow { collection: string; id: string; data: unknown; updated_at?: string }

function cloudUpsert(collection: Collection, items: { id: string; data: unknown }[]): void {
  const sb = getSupabase();
  if (!sb || items.length === 0) return;
  const rows: DocRow[] = items.map(i => ({ collection, id: i.id, data: i.data, updated_at: new Date().toISOString() }));
  void sb.from('documents').upsert(rows, { onConflict: 'collection,id' })
    .then(({ error }) => { if (error) console.warn('[store] upsert 실패', collection, error.message); });
}

function cloudDelete(collection: Collection, ids: string[]): void {
  const sb = getSupabase();
  if (!sb || ids.length === 0) return;
  void sb.from('documents').delete().eq('collection', collection).in('id', ids)
    .then(({ error }) => { if (error) console.warn('[store] delete 실패', collection, error.message); });
}

/** 리스트형 컬렉션: 로컬 전체 ← 클라우드 전체 */
async function pullList<T extends { id: string }>(collection: Collection, seed: T[]): Promise<void> {
  const sb = getSupabase()!;
  const { data, error } = await sb.from('documents').select('id,data,updated_at').eq('collection', collection);
  if (error) throw error;
  const key = STORAGE_KEYS[collection];
  if (!data || data.length === 0) {
    // 클라우드가 비어 있으면 로컬(또는 시드)로 최초 1회 채운다
    const local = readLocal<T[]>(key, seed);
    if (local.length) cloudUpsert(collection, local.map(d => ({ id: d.id, data: d })));
    return;
  }
  const items = (data as DocRow[]).map(r => r.data).filter(isDoc) as T[];
  writeLocal(key, items);
}

async function pullMap(collection: Collection): Promise<void> {
  const sb = getSupabase()!;
  const { data, error } = await sb.from('documents').select('data').eq('collection', collection).eq('id', MAP_ROW_ID).maybeSingle();
  if (error) throw error;
  const key = STORAGE_KEYS[collection];
  if (!data) {
    const local = readLocal<Record<string, unknown>>(key, {});
    if (Object.keys(local).length) cloudUpsert(collection, [{ id: MAP_ROW_ID, data: local }]);
    return;
  }
  const map = (data as DocRow).data;
  if (typeof map !== 'object' || map === null || Array.isArray(map)) return;
  writeLocal(key, map);
}

function applyRemoteChange(payload: { eventType: string; new: DocRow | Record<string, never>; old: Partial<DocRow> }): void {
  const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
  const collection = row.collection as Collection | undefined;
  if (!collection || !(collection in STORAGE_KEYS)) return;
  const key = STORAGE_KEYS[collection];

  if (collection === 'suspensions') {
    const map = (row as DocRow).data;
    if (payload.eventType !== 'DELETE' && typeof map === 'object' && map !== null && !Array.isArray(map)) writeLocal(key, map);
    return;
  }
  const list = readLocal<{ id: string }[]>(key, []);
  if (payload.eventType === 'DELETE') {
    writeLocal(key, list.filter(i => i.id !== row.id));
    return;
  }
  const incoming = (row as DocRow).data;
  if (!isDoc(incoming)) return;
  const idx = list.findIndex(i => i.id === incoming.id);
  if (idx >= 0) {
    if (JSON.stringify(list[idx]) === JSON.stringify(incoming)) return; // 자기 변경의 에코
    list[idx] = incoming;
  } else {
    list.unshift(incoming);
  }
  writeLocal(key, list);
}

let syncStarted = false;
/** Supabase 연결 시작. 환경변수가 없으면 아무 일도 하지 않는다. */
export async function startCloudSync(): Promise<void> {
  if (syncStarted || !isCloudEnabled()) return;
  syncStarted = true;
  setSyncState('connecting');
  try {
    await Promise.all([
      pullList<IssueReport>('reports', MOCK_REPORTS),
      pullList<Announcement>('announcements', []),
      pullList<SportsApplication>('sports_apps', MOCK_SPORTS_APPLICATIONS),
      pullList<Penalty>('penalties', []),
      pullList<MaintenanceReport>('maintenance_reports', []),
      pullMap('suspensions'),
    ]);
    const sb = getSupabase()!;
    sb.channel('documents-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'documents' }, (p) => {
        applyRemoteChange(p as unknown as Parameters<typeof applyRemoteChange>[0]);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setSyncState('live');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSyncState('error');
      });
  } catch (e) {
    console.warn('[store] 클라우드 동기화 실패 — 로컬 모드로 계속', e);
    setSyncState('error');
  }
}

/** 신고 사진 저장. 클라우드 모드면 Storage 버킷에 올리고 공개 URL을, 아니면 data URL 그대로 반환 */
export async function uploadReportImage(dataUrl: string, reportId: string): Promise<string> {
  const sb = getSupabase();
  if (!sb || !dataUrl.startsWith('data:')) return dataUrl;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const ext = blob.type.includes('png') ? 'png' : 'jpg';
    const path = `${reportId}.${ext}`;
    const { error } = await sb.storage.from('report-images').upload(path, blob, { contentType: blob.type, upsert: true });
    if (error) throw error;
    return sb.storage.from('report-images').getPublicUrl(path).data.publicUrl;
  } catch (e) {
    console.warn('[store] 이미지 업로드 실패 — data URL 유지', e);
    return dataUrl;
  }
}

// ── 초기화 ────────────────────────────────────────────────────────
export function initStore(): void {
  if (!localStorage.getItem(STORAGE_KEYS.reports)) {
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(MOCK_REPORTS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.sports_apps)) {
    localStorage.setItem(STORAGE_KEYS.sports_apps, JSON.stringify(MOCK_SPORTS_APPLICATIONS));
  }
  void startCloudSync();
}

/** 데모용: 로컬 데이터를 시드로 되돌린다 (클라우드 모드에서는 클라우드도 덮어씀) */
export function resetDemoData(): void {
  const reports = MOCK_REPORTS;
  const sports = MOCK_SPORTS_APPLICATIONS;
  writeLocal(STORAGE_KEYS.reports, reports);
  writeLocal(STORAGE_KEYS.sports_apps, sports);
  writeLocal(STORAGE_KEYS.announcements, []);
  writeLocal(STORAGE_KEYS.penalties, []);
  writeLocal(STORAGE_KEYS.suspensions, {});
  writeLocal(STORAGE_KEYS.maintenance_reports, []);
  const sb = getSupabase();
  if (sb) {
    void sb.from('documents').delete().neq('id', '').then(() => {
      cloudUpsert('reports', reports.map(r => ({ id: r.id, data: r })));
      cloudUpsert('sports_apps', sports.map(a => ({ id: a.id, data: a })));
    });
  }
}

// ── Reports ───────────────────────────────────────────────────────
const KEY = STORAGE_KEYS.reports;

export function loadReports(): IssueReport[] {
  return readLocal<IssueReport[]>(KEY, MOCK_REPORTS);
}

export function saveReports(reports: IssueReport[]): void {
  writeLocal(KEY, reports);
  cloudUpsert('reports', reports.map(r => ({ id: r.id, data: r })));
}

export function addReport(report: IssueReport): void {
  // blob URL은 다른 탭에서 접근 불가 — 저장 시 제거 (data: URL은 유지)
  const toSave = report.imageUrl?.startsWith('blob:') ? { ...report, imageUrl: '' } : report;
  writeLocal(KEY, [toSave, ...loadReports()]);
  cloudUpsert('reports', [{ id: toSave.id, data: toSave }]);
}

export function updateReport(id: string, updates: Partial<IssueReport>): void {
  let changed: IssueReport | null = null;
  const next = loadReports().map(r => {
    if (r.id !== id) return r;
    changed = { ...r, ...updates, updatedAt: updates.updatedAt ?? new Date().toISOString() };
    if (updates.status === '완료' && !changed.resolvedAt) changed.resolvedAt = changed.updatedAt;
    return changed;
  });
  writeLocal(KEY, next);
  if (changed) cloudUpsert('reports', [{ id, data: changed }]);
}

/** 중복 신고를 원본에 합친다: 원본 duplicateCount +1, 사용자 흔적은 댓글로 남김 */
export function mergeDuplicate(originalId: string, reporter: string, note?: string): void {
  const original = loadReports().find(r => r.id === originalId);
  if (!original) return;
  const comment = {
    id: `c-dup-${Date.now()}`,
    author: reporter,
    role: 'user' as const,
    text: note?.trim() ? `[같은 문제 신고] ${note.trim()}` : '[같은 문제 신고] 저도 같은 문제를 겪고 있어요.',
    createdAt: new Date().toISOString(),
  };
  updateReport(originalId, {
    duplicateCount: (original.duplicateCount ?? 0) + 1,
    comments: [...original.comments, comment],
  });
}

// ── Announcements ────────────────────────────────────────────────
const ANN_KEY = STORAGE_KEYS.announcements;

export function loadAnnouncements(): Announcement[] {
  return readLocal<Announcement[]>(ANN_KEY, []);
}

export function addAnnouncement(a: Announcement): void {
  writeLocal(ANN_KEY, [a, ...loadAnnouncements()]);
  cloudUpsert('announcements', [{ id: a.id, data: a }]);
}

export function deleteAnnouncement(id: string): void {
  writeLocal(ANN_KEY, loadAnnouncements().filter(a => a.id !== id));
  cloudDelete('announcements', [id]);
}

// ── Sports Applications ──────────────────────────────────────────
const SA_KEY = STORAGE_KEYS.sports_apps;

export function loadSportsApplications(): SportsApplication[] {
  const raw = localStorage.getItem(SA_KEY);
  if (!raw) localStorage.setItem(SA_KEY, JSON.stringify(MOCK_SPORTS_APPLICATIONS));
  return readLocal<SportsApplication[]>(SA_KEY, MOCK_SPORTS_APPLICATIONS);
}

export function addSportsApplication(app: SportsApplication): void {
  writeLocal(SA_KEY, [app, ...loadSportsApplications()]);
  cloudUpsert('sports_apps', [{ id: app.id, data: app }]);
}

export function updateSportsApplication(id: string, updates: Partial<SportsApplication>): void {
  let changed: SportsApplication | null = null;
  const next = loadSportsApplications().map(a => {
    if (a.id !== id) return a;
    changed = { ...a, ...updates, updatedAt: updates.updatedAt ?? new Date().toISOString() };
    return changed;
  });
  writeLocal(SA_KEY, next);
  if (changed) cloudUpsert('sports_apps', [{ id, data: changed }]);
}

// ── Penalties ────────────────────────────────────────────────────
const PENALTY_KEY = STORAGE_KEYS.penalties;

export function loadPenalties(): Penalty[] {
  return readLocal<Penalty[]>(PENALTY_KEY, []);
}

export function addPenalty(p: Penalty): void {
  writeLocal(PENALTY_KEY, [p, ...loadPenalties()]);
  cloudUpsert('penalties', [{ id: p.id, data: p }]);
}

export function getUserPenalties(userId: string): Penalty[] {
  return loadPenalties().filter(p => p.userId === userId);
}

export function getUserPenaltyCount(userId: string): number {
  return getUserPenalties(userId).length;
}

// ── Suspensions ──────────────────────────────────────────────────
const SUSPENSION_KEY = STORAGE_KEYS.suspensions;

type SuspensionMap = Record<string, { suspended: boolean; by?: string; at?: string }>;

function loadSuspensionsRaw(): SuspensionMap {
  return readLocal<SuspensionMap>(SUSPENSION_KEY, {});
}

function saveSuspensions(data: SuspensionMap): void {
  writeLocal(SUSPENSION_KEY, data);
  cloudUpsert('suspensions', [{ id: MAP_ROW_ID, data }]);
}

export function isUserSuspended(userId: string): boolean {
  return loadSuspensionsRaw()[userId]?.suspended ?? false;
}

export function suspendUser(userId: string, by: string): void {
  const data = loadSuspensionsRaw();
  data[userId] = { suspended: true, by, at: new Date().toISOString() };
  saveSuspensions(data);
}

export function unsuspendUser(userId: string): void {
  const data = loadSuspensionsRaw();
  delete data[userId];
  saveSuspensions(data);
}

// ── Maintenance Reports (AI 주간 예방정비 리포트) ─────────────────
const MR_KEY = STORAGE_KEYS.maintenance_reports;

export function loadMaintenanceReports(): MaintenanceReport[] {
  return readLocal<MaintenanceReport[]>(MR_KEY, []);
}

export function addMaintenanceReport(r: MaintenanceReport): void {
  writeLocal(MR_KEY, [r, ...loadMaintenanceReports()]);
  cloudUpsert('maintenance_reports', [{ id: r.id, data: r }]);
}
