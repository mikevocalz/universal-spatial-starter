// The browser chunk next-client.ts loads after the page has loaded. Everything
// that is not needed before first paint lives here: the SDK, the hub's
// helpers, the scrubber (through ./hooks.ts), sampling and the runtime info.
import { captureException, captureRouterTransitionStart, init, setTags, setUser, startSpan } from '@sentry/nextjs';
import { registerObservabilitySink } from '../hub.ts';
import { getRuntimeInfo } from '../runtime.ts';
import { resolveSampling } from '../sampling.ts';
import { beforeBreadcrumb, beforeSend, beforeSendSpan, runtimeOptions, webDataCollection } from './hooks.ts';
import { createSentrySink } from './sink.ts';

const realm = globalThis as typeof globalThis & { _sentryRouteManifest?: string };

export function startBrowserSdk(dsn: string, early: readonly unknown[]): (href: string, navigationType: string) => void {
  // apps/web/next.config.ts builds the route manifest and inlines it here, not
  // into first-load JS where withSentryConfig would put it. The SDK reads it
  // from this global to name navigation spans by route.
  const manifest = process.env.NEXT_PUBLIC_SENTRY_ROUTE_MANIFEST;
  if (manifest) realm._sentryRouteManifest ??= manifest;
  const runtime = getRuntimeInfo();
  const sampling = resolveSampling(runtime.appEnv, { traces: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE });
  // Default integrations include browserTracingIntegration (pageload and
  // navigation spans, Web Vitals). Session Replay is not added: PostHog owns
  // replay (docs/adr/0017), and next.config.ts strips its code.
  init({
    dsn,
    ...runtimeOptions(runtime),
    tracesSampleRate: sampling.traces,
    dataCollection: webDataCollection(),
    beforeSend,
    beforeSendSpan,
    beforeBreadcrumb,
  });
  registerObservabilitySink(createSentrySink({ captureException, startSpan, setTags, setUser }));
  for (const error of early) {
    captureException(error, { mechanism: { type: 'onerror', handled: false } });
  }
  return captureRouterTransitionStart;
}
