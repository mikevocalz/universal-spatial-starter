# 13. PostHog for product analytics, experiments and session replay

Date: 2026-11-29

## Status

Proposed. Implements the PostHog section of the spec ("Privacy: configurable analytics consent, opt-out controls and retention settings").

## Context

The storefront needs product analytics (discovery, shopping, Studio+ and spatial funnels), experiments on presentation, and session replay, on the Next.js app, the Expo app and the server. Sentry (`@acme/observability`) is already the error and performance tool.

Constraints:

- Consent first. Nothing may reach a vendor before the person grants it, and a withdrawal must stop collection.
- Shoppers type addresses, card details and contact data, and the apps open cameras and private room designs. None of that may reach analytics.
- Revenue and subscription numbers must come from verified billing events, not from clients that can be tampered with or retried.
- The web shell routes have only a few KB of first-load budget left (`docs/perf/budgets.json`).
- Expo SDK 58 and React Native 0.88 run the New Architecture.

## Decision

1. **PostHog owns product analytics, experiments and session replay. Sentry owns errors, crashes and performance.** PostHog's exception autocapture, web vitals and React Native error tracking are off, so each signal has one home.
2. **One `Analytics` interface** (`capture`, `screen`, `identify`, `alias`, `reset`, `group`, `setConsent`, `flags`) in `@acme/analytics`, with a posthog-js adapter for web, a posthog-react-native adapter for native (platform forks through `.web.tsx` / `.native.tsx` and the `react-native` export condition) and a posthog-node adapter for the server.
3. **A typed event registry is the allowlist.** Each event declares its properties and a `source`. Purchases, refunds and the subscription lifecycle are `server` events: the client refuses them in its types and at runtime, and the server requires an `eventId`, sent as a UUID v5 `uuid` and claimed in a dedupe store, because PostHog does not document deduplication on `uuid`.
4. **Consent gates loading, not just sending.** The SDK is loaded (web: a lazy chunk) or constructed (native) only after consent, and starts opted out. One sanitizer runs as `before_send` on both client SDKs and before every server capture.
5. **Anonymous by default.** `identify` takes only the opaque Better Auth user id; person profiles are for identified users only.
6. **Flags never decide entitlements, authorization or prices.** `@acme/experimentation` enforces this with key and value types (`SafeFlagKey`, `FlagDerived` / `NotFlagDerived`).
7. **Mobile session replay stays off** until `@posthog/react-native-plugin` is verified on the New Architecture with a native build, its bundled error tracking is kept off, and camera screens are confirmed out of recordings (`docs/analytics/posthog.md`).
8. **Dashboards are code.** Ten definitions in `packages/analytics/dashboards/`, checked against the registry by tests and created by a dry-run-by-default provisioning script.

## Alternatives considered

- **Sentry for product analytics too.** Sentry has no funnels, retention, experiments or product dashboards. Rejected.
- **Vercel Web Analytics or Google Analytics.** Web only, no native SDK, no experiments or replay. Rejected.
- **`instrumentation-client.ts` for posthog-js**, as PostHog's Next.js guide suggests. It puts posthog-js (about 130 KB gzip) in every route's first-load JS and initializes before consent. Rejected for the lazy chunk.
- **Session replay on mobile now.** The plugin could not be built or run here, is a legacy bridge module, and duplicates Sentry's crash capture. Deferred (point 7).
- **Client-side purchase events.** Easy to double count and to forge. Rejected for server events from verified webhooks.

## Consequences

- No analytics until someone answers the first-visit prompt or turns on "Share usage data" under You > Analytics and privacy, unless a deployment sets `*_ANALYTICS_CONSENT_REQUIRED=false`.
- Web routes carry only a small host component up front (0.15 to 0.8 KB gzip per route, measured in `docs/analytics/posthog.md`, "Bundle cost"); stored consent, page views and the prompt load after hydration, posthog-js only after consent. The lazy chunk must not share kit modules with the shell.
- Native has no code splitting, so posthog-react-native and `@posthog/core` are in the main Hermes bundle (527,652 bytes on iOS and 528,100 on Android after the Metro alias to the SDK's client module, which saves about 75 KB per platform). The native budgets in `docs/perf/budgets.json` need an owner decision.
- The native SDK cannot turn flag requests off on a live client; the facade withholds every call that would trigger one after withdrawal (`docs/analytics/posthog.md`, "Flags after withdrawal").
- New events and properties need a registry change, and `docs/analytics/events.md` is regenerated from it (the tests fail when it is stale).
- The billing PR must pass a durable `DedupeStore`, and the auth PR wires `identify` and `reset` to sign-in and sign-out.
- Retention windows are PostHog settings, documented in `docs/analytics/posthog.md`, not code.
