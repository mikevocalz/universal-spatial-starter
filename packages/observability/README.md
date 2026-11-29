# @acme/observability

Engineering diagnostics for ATELIER: Sentry errors, traces, profiles and release health on iOS, Android, Quest, PICO, web, and the Next.js server and edge runtimes. Product analytics and session replay belong to PostHog (`@acme/analytics`), not here. Decision record: [ADR 0017](../../docs/adr/0017-sentry-observability.md). Setup: [docs/observability/sentry.md](../../docs/observability/sentry.md).

## Entry points

| Import | Use from | Loads an SDK |
| --- | --- | --- |
| `@acme/observability` | Any package or app. Reporting helpers and status. | No |
| `@acme/observability/hub` | Lazily, from code that must not add the hub to first-load JS (the web error boundaries). The reporting helpers only. | No |
| `@acme/observability/runtime` | Anywhere. `getRuntimeInfo()`: environment, platform, version, build, release. | No |
| `@acme/observability/sentry/expo` | `apps/mobile/app/_layout.tsx` only. | `@sentry/react-native` |
| `@acme/observability/sentry/next-client` | `apps/web/instrumentation-client.ts` only. | `@sentry/nextjs`, lazily |
| `@acme/observability/sentry/next-server` | `apps/web/instrumentation.ts` and `sentry.{server,edge}.config.ts` only. | `@sentry/nextjs` |

Packages never import a Sentry SDK. They call the helpers below, which do nothing until an app has started Sentry and do nothing at all when it is not configured.

## API (`@acme/observability`)

```ts
captureDomainError(domain: ObservabilityDomain, error: unknown, context?: DomainContext): void
withDomainSpan<T>(domain: ObservabilityDomain, name: string, callback: () => T, attributes?: SpanAttributes): T
captureBoundaryError(error: unknown, context: { boundary: string; digest?: string }): void
setObservabilityRoute(route: string): void            // tag `route`, query string dropped
setDeviceCapabilities(capabilities: Record<string, boolean | string | null | undefined>): void  // tags `device.<key>`
setObservabilityUser(userId: string | null): void     // opaque id only; null on sign-out
getObservabilityStatus(): 'unconfigured' | 'loading' | 'ready' | 'error'
subscribeObservabilityStatus(listener: () => void): () => void
useObservabilityStatus(): ObservabilityStatus         // React hook
```

`captureDomainError` tags the event `domain`, puts `context` under the `domain` context, and adds the domain to the fingerprint, so one error type in two domains is two issues. `context` is for the facts that explain a failure (`{ stage: 'device', backend: 'webgpu' }`). Never pass request or response bodies, payment objects, URLs with credentials, or anything that identifies a person. The scrubber would remove most of it, but the call site is the first line of defence.

`withDomainSpan` runs `callback` in a span with op `domain` and attribute `app.domain`. Async callbacks end the span when the promise settles. Without Sentry it just calls `callback`.

Domains (`OBSERVABILITY_DOMAINS`): `auth`, `products`, `cart`, `checkout.stripe`, `purchase.revenuecat`, `entitlements.sync`, `payload`, `neon`, `spatial.room`, `spatial.webgpu`, `spatial.skia`, `spatial.xr`, `assets.3d`, `webhooks`.

### Status

| Status | Meaning | Helpers |
| --- | --- | --- |
| `unconfigured` | No DSN for this runtime. One development warning was logged. | No-ops |
| `loading` | Web only: DSN set, SDK chunk loading after the page's `load` event. | Captures buffered (25 at most) |
| `ready` | Sentry is running. | Live |
| `error` | The SDK failed to start. | No-ops, buffer dropped |

## Environment variables

None are required. Without a DSN the app builds and runs with Sentry off.

| Variable | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | mobile (inlined at build) | Native and Expo web DSN |
| `NEXT_PUBLIC_SENTRY_DSN` | web browser (inlined at build); server fallback | Web DSN |
| `SENTRY_DSN` | web server and edge | Server DSN; falls back to `NEXT_PUBLIC_SENTRY_DSN` |
| `SENTRY_ORG`, `SENTRY_PROJECT` | build machines (EAS, Vercel) | Where source maps and debug files go |
| `SENTRY_AUTH_TOKEN` | build machines only, as a secret | Enables source map and debug file upload. Never committed, never `EXPO_PUBLIC_`/`NEXT_PUBLIC_`. |
| `APP_ENV` | everywhere | `development`, `staging` or `production`: Sentry `environment` and the sampling row |
| `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | mobile, optional | Overrides the traces rate (0 to 1) |
| `EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE` | mobile, optional | Overrides the profiles rate (0 to 1) |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | web browser, optional | Overrides the traces rate |
| `SENTRY_TRACES_SAMPLE_RATE` | web server and edge, optional | Overrides the traces rate |

An override that is not a number from 0 to 1 is ignored and the default applies.

## Sampling

| `APP_ENV` | Traces | Profiles (native only) |
| --- | --- | --- |
| `development` | 1.0 | 1.0 |
| `staging` | 0.5 | 0.5 |
| `production` | 0.1 | 0.1 |

Profiles are a share of sampled traces. Errors are always sent (no error sampling). Web and server do not profile: browser profiling needs a document policy header and Node profiling a native add-on, and neither is set up.

## What is never sent

One scrubber (`src/scrub.ts`), wired into every SDK as `beforeSend`, `beforeSendTransaction` (native), `beforeSendSpan` (web and server, span streaming) and `beforeBreadcrumb` (`src/sentry/hooks.ts`). Each hook fails closed: if scrubbing throws, the event or breadcrumb is dropped and a span keeps only its ids and timings.

- Headers `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, CSRF tokens, `stripe-signature`, `x-revenuecat-signature`.
- Keys containing password, secret, token, api key, session, cookie, card number, cvc/cvv, iban, account or routing number, private key, signature, credential, and short keys such as `pin`, `otp`, `exp`.
- Request bodies, cookies and server env; fetch and XHR breadcrumb bodies; span body, payload and DB parameter attributes.
- Stripe objects (payment intents, charges, checkout sessions, events, anything with a `client_secret`) and RevenueCat webhook and CustomerInfo payloads, replaced whole.
- Email addresses, phone numbers and IPv4 addresses in any string.
- Token query and fragment parameters (`code`, `state`, `token`, `access_token`, `key`, `email`, and the sensitive keys above), including Sentry core 10's split-off `http.query` and `http.fragment` on breadcrumbs and spans, and bare `token=...&page=2` style strings anywhere in breadcrumb data or messages.
- User fields other than the opaque `id`.
- Image, video, screenshot and camera-frame attachments. Native screenshots and view hierarchies are off as well.
- Stack frame local variables.

Native crash events are sent by the native SDKs and skip these hooks, so native network breadcrumbs are off at the source (`enableNetworkBreadcrumbs: false` on iOS, `enableNetworkEventBreadcrumbs: false` on Android), and Sentry's server-side Advanced Data Scrubbing is the backstop ([docs/observability/sentry.md](../../docs/observability/sentry.md#7-native-crashes-and-server-side-scrubbing)).

On top of the scrubber: `sendDefaultPii: false` on native, and on web and server the 11.x `dataCollection` option with user info, cookies, bodies, query strings, GraphQL, AI, MCP, DB query data and frame variables off, and only an allow-list of harmless headers.

Tests: `pnpm --filter @acme/observability test` (`src/scrub.test.ts`, `src/hub.test.ts`, `src/sampling.test.ts`).
