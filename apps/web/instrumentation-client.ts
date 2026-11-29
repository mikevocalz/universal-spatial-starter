// Browser entry Next runs before hydration. Sentry loads after the page has
// loaded (packages/observability/src/sentry/next-client.ts); without
// NEXT_PUBLIC_SENTRY_DSN nothing is loaded.
import { initSentryBrowser, onRouterTransitionStart as startNavigationSpan } from '@acme/observability/sentry/next-client';

initSentryBrowser();

/** Next calls this on every client navigation; Sentry starts the navigation span. */
export function onRouterTransitionStart(href: string, navigationType: string): void {
  startNavigationSpan(href, navigationType);
}
