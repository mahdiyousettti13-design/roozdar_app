import {useEffect, useState} from 'react';

/**
 * Checks whether the browser/WebView reports an active network connection.
 * Defaults to `true` when `navigator` is unavailable so offline planner features never break.
 */
export function isAppOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

/**
 * Subscribes to reactive online/offline transitions, including WebView resume/focus checks
 * so Android APK state always stays accurate after waking from background or toggling Airplane mode.
 */
export function subscribeNetworkStatus(listener: (online: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let lastKnown = isAppOnline();
  const emitIfChanged = () => {
    const next = isAppOnline();
    if (next !== lastKnown) {
      lastKnown = next;
      listener(next);
    }
  };

  const onVisibilityOrFocus = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      emitIfChanged();
    }
  };

  window.addEventListener('online', emitIfChanged);
  window.addEventListener('offline', emitIfChanged);
  window.addEventListener('focus', onVisibilityOrFocus);
  document.addEventListener('visibilitychange', onVisibilityOrFocus);

  return () => {
    window.removeEventListener('online', emitIfChanged);
    window.removeEventListener('offline', emitIfChanged);
    window.removeEventListener('focus', onVisibilityOrFocus);
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
  };
}

/**
 * React hook returning live device connectivity status (`true` = online, `false` = offline).
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() => isAppOnline());

  useEffect(() => {
    setOnline(isAppOnline());
    return subscribeNetworkStatus(setOnline);
  }, []);

  return online;
}

/**
 * Validates pre-flight network and mixed-content conditions before issuing an external API request.
 * Returns a clear Persian error message if blocked, or `null` if safe to attempt `fetch`.
 */
export function getNetworkPreflightError(targetUrl?: string): string | null {
  if (!isAppOnline()) {
    return 'اتصال اینترنت قطع است. بخش‌های اصلی روزدار به‌صورت ۱۰۰٪ آفلاین کار می‌کنند؛ برای گفتگو یا تست مدل هوش مصنوعی به اینترنت متصل شوید.';
  }

  if (
    targetUrl &&
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    /^http:\/\//i.test(targetUrl.trim())
  ) {
    return 'به دلیل اجرای امن برنامه روی بستر HTTPS (از جمله نسخه اندروید)، آدرس Base URL سرور هوش مصنوعی نیز باید با https:// شروع شود؛ درخواست‌های http:// مسدود می‌شوند.';
  }

  return null;
}

/**
 * Sleeps for `ms` milliseconds while honoring an optional AbortSignal immediately.
 */
export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, {once: true});
    }
  });
}
