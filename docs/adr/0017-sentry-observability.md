# 17. Sentry for engineering observability

Date: 2026-11-29

## Status

Accepted.

## Context

ATELIER runs on iOS, Android, Quest and PICO (one Expo app), the web (Next.js 16, Turbopack, fully static routes), and Next's Node and edge runtimes. Crashes and handled failures in spatial rendering (WebGPU, Skia, Viro, Rive, three.js) and, later, in auth, cart, checkout and purchases need one place with releases, source maps and alerting. PostHog (`@acme/analytics`, built in parallel) owns product analytics and session replay. Payment, account and room-capture data must never reach a diagnostics vendor. The app must build and run with no provider credentials.

## Decision

1. **One SDK per runtime.** `@sentry/react-native` 8.28.1 for mobile (the newest 8.28.x: Expo SDK 58 names `~8.28.1`, [DEPENDENCIES-HELD](../DEPENDENCIES-HELD.md)). `@sentry/nextjs` 11.20.0 for browser, Node and edge. No `@sentry/node` or `@sentry/browser` beside them.
2. **One package, one seam.** `@acme/observability` holds the SDK-free API (`captureDomainError`, `withDomainSpan`, `captureBoundaryError`, tags, user, status) and one init module per runtime (`sentry/expo`, `sentry/next-client`, `sentry/next-server`). Other packages import only the SDK-free entry. Init reads `@acme/observability/runtime` for `environment`, `release` and `dist`.
3. **Typed domains.** Every handled failure names one of 14 domains (`auth` … `webhooks`), which becomes a tag and part of the fingerprint, so issues are owned per domain and alerts can filter money paths.
4. **Privacy by default.** One scrubber for every SDK hook (`beforeSend`, `beforeSendTransaction` on native, `beforeSendSpan` on web and server, `beforeBreadcrumb`), failing closed, with unit tests. `sendDefaultPii: false` on native; `dataCollection` with personal data off on web and server (11.x replaced `sendDefaultPii`). Screenshots and view hierarchies off. The user is an opaque id.
5. **No Session Replay in Sentry.** PostHog records sessions; two replay products would double the cost and the privacy surface. Replay code is excluded from the web bundle (`includeWebReplay: false`, `bundleSizeOptimizations`).
6. **Unconfigured is a supported state.** No DSN: no init, one development warning per runtime, `getObservabilityStatus()` is `unconfigured`, every helper is a no-op, builds produce no source maps.
7. **Web loads Sentry after `load`.** The browser SDK is a lazy chunk (about 60 KB gzip) so it stays out of first-load JS; early errors are buffered and Web Vitals are still captured.
8. **No native feedback widget by default.** The starter does not register Sentry feedback or expose a feedback button. On the pinned SDK, native Metro substitutes a pass-through for the optional widget mounted by `Sentry.wrap`; touch breadcrumbs, profiling, error capture, and Expo Router integration still use Sentry's own implementation. To add Sentry's native widget, set `ATELIER_SENTRY_NATIVE_FEEDBACK=1` for Metro and rebuild the app. A different SDK version uses the upstream provider until revalidated.
8. **Sampling per environment**, overridable by optional variables: traces and profiles 1.0 in development, 0.5 in staging, 0.1 in production. Profiling on native only.

## Alternatives considered

- **Sentry Session Replay instead of PostHog replay.** Rejected: PostHog is the product-analytics tool and already records sessions with its own masking.
- **Loading the web SDK eagerly in `instrumentation-client.ts`** (Sentry's default). Rejected: about 60 KB gzip on every route's first load against budgets with 3% headroom.
- **`Sentry.ErrorBoundary` on web.** Rejected: Next's `error.tsx` is the App Router's boundary and gives `reset` and `digest`.
- **A custom `global-error.tsx`.** Dropped: it added about 540 bytes gzip to every route's first-load JS (its own document, fonts and an offline fallback, beside the built-in one Next always ships), and `/` had only 413 bytes of headroom. Root-layout errors are still captured: on the client, Next's built-in global error reports them with `window.reportError`, which the boot's early buffer or the SDK's global handler catches; during server rendering they reach `onRequestError`. What is lost is the branded screen for root-layout failures only; route errors keep it through `error.tsx`.
- **Separate `@sentry/node` for the server.** Rejected: `@sentry/nextjs` covers Node and edge and owns `onRequestError`.
- **A tunnel route against ad blockers.** Deferred: `tunnelRoute` is deprecated in 11.x and the replacement needs a Node handler; documented in `docs/observability/sentry.md`.
- **Newest `@sentry/react-native` (8.37.0).** Held: outside SDK 58's `~8.28.1`, so `expo install --check` fails (ADR 0009 rule 3).

## Consequences

- Bundle size. `@sentry/react-native` adds about 0.74 MB to the iOS Hermes bundle and 0.67 MB to Android (5,846,032 and 6,121,116 bytes on Linux, against budgets of 5,253,992 and 5,611,464). Every web route gains 437 bytes gzip of first-load JS without a DSN and 884 with one; `/immersive`, which reports from its own code, carries the hub as well (+883 / +1,427). `/` gains 254 bytes less (+183 / +630) because `ShowcaseScreen` no longer bundles its demo list as a default prop. See docs/observability/sentry.md, "Bundle size". `docs/perf/budgets.json` is unchanged: raising the native budgets is the owner's call. `/`, which had 413 bytes of headroom on Linux before this branch, has 230 left as CI measures it (no DSN); a build with a DSN would be 217 over that budget.
- Errors that reach the browser before the SDK loads are buffered, up to 10 uncaught and 25 domain errors; more are dropped.
- Later PRs (auth, products, cart, checkout, purchases, entitlements, Payload, Neon, webhooks) call `captureDomainError` at the points listed in `docs/observability/sentry.md`, and the Neon/Payload PR enables database tracing there.
- Source maps upload only when `SENTRY_AUTH_TOKEN` is set on the build machine; native builds without it skip the upload step instead of failing.
- Alerts, monitors and projects are created by hand ([alerts.md](../observability/alerts.md)).
