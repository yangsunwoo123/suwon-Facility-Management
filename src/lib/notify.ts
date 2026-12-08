/**
 * B-1 · 알림
 * - 브라우저 Notification 권한이 있으면 OS 알림(설치형 PWA에서는 홈화면 앱 알림으로 뜸).
 * - 없으면 앱 내 토스트 이벤트('app-toast')로 폴백. <ToastHost/>가 받아 그린다.
 * - 서버 푸시(Web Push/VAPID)는 사용자 작업 항목 — README 참고.
 */
export interface ToastPayload {
  id: string;
  title: string;
  body?: string;
  tone?: 'info' | 'success' | 'warning' | 'danger' | 'ai';
  /** ms. 기본 3500 */
  duration?: number;
}

const EVT = 'app-toast';

export function notifySupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notifyPermission(): NotificationPermission | 'unsupported' {
  return notifySupported() ? Notification.permission : 'unsupported';
}

export async function requestNotifyPermission(): Promise<boolean> {
  if (!notifySupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const r = await Notification.requestPermission();
  return r === 'granted';
}

/** 앱 내 토스트만 띄운다 */
export function toast(p: Omit<ToastPayload, 'id'> & { id?: string }): void {
  window.dispatchEvent(new CustomEvent<ToastPayload>(EVT, {
    detail: { id: p.id ?? `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...p },
  }));
}

export function onToast(cb: (p: ToastPayload) => void): () => void {
  const h = (e: Event) => cb((e as CustomEvent<ToastPayload>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
}

/** OS 알림 시도 → 실패/미허용 시 토스트 */
export async function notify(title: string, body?: string, opts: { tone?: ToastPayload['tone']; tag?: string; url?: string } = {}): Promise<void> {
  if (notifySupported() && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const options: NotificationOptions = { body, icon: '/og-icon-512.png', badge: '/og-icon-512.png', tag: opts.tag, data: { url: opts.url } };
      if (reg) { await reg.showNotification(title, options); return; }
      new Notification(title, options);
      return;
    } catch { /* fall through */ }
  }
  toast({ title, body, tone: opts.tone ?? 'info' });
}
