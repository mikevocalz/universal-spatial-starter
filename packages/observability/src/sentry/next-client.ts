// Sentry boot for the browser side of apps/web, imported by
// apps/web/instrumentation-client.ts. This module is in every route's
// first-load JS, so it holds only what must run before first paint: the DSN
// check, the `loading` mark (src/boot.ts) and a small buffer for uncaught errors. The SDK,
// the hub's helpers, the scrubber, sampling and the runtime info all load
// with ./next-browser-sdk.ts once the page has loaded. Until then:
// - captureDomainError calls are buffered by the hub (25 at most);
// - uncaught errors and rejections are buffered here (10 at most);
// - Web Vitals are still measured: the SDK's observers read buffered
//   performance entries, and the pageload span starts at timeOrigin.
import { setBootStatus } from '../boot.ts';

const MAX_EARLY_ERRORS = 10;

let routerTransitionStart: ((href: string, navigationType: string) => void) | null = null;

/** Starts loading Sentry when NEXT_PUBLIC_SENTRY_DSN is set; otherwise one development warning and every helper stays a no-op. */
export function initSentryBrowser(): void {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) {
    // Inlined rather than devWarn() so a production build drops the string too.
    if (process.env.NODE_ENV !== 'production') console.warn('[observability] NEXT_PUBLIC_SENTRY_DSN is not set; Sentry is off for this build.');
    return;
  }
  setBootStatus('loading');

  const early: unknown[] = [];
  const onError = (event: ErrorEvent | PromiseRejectionEvent) => {
    if (early.length < MAX_EARLY_ERRORS) early.push('reason' in event ? event.reason : (event.error ?? new Error(event.message)));
  };
  const listen = (on: boolean) => {
    for (const type of ['error', 'unhandledrejection'] as const) {
      if (on) window.addEventListener(type, onError);
      else window.removeEventListener(type, onError);
    }
  };
  listen(true);

  const load = () => {
    import('./next-browser-sdk.ts')
      .then(({ startBrowserSdk }) => {
        listen(false);
        routerTransitionStart = startBrowserSdk(dsn, early);
      })
      .catch(() => {
        listen(false);
        if (process.env.NODE_ENV !== 'production') console.warn('[observability] Sentry failed to load.');
        setBootStatus('error');
      });
  };
  const schedule = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(load, { timeout: 3000 }) : setTimeout(load, 0));
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}

/** Next calls this (through apps/web/instrumentation-client.ts) on every client navigation. */
export function onRouterTransitionStart(href: string, navigationType: string): void {
  routerTransitionStart?.(href, navigationType);
}
