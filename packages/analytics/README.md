# @acme/analytics

Product analytics, page and screen views, consent and session replay on
PostHog, for the Next.js app, the Expo app and server code. One `Analytics`
interface on every platform:

```ts
capture(event, properties)   // registry events only
screen(name, properties)
identify(userId)             // the opaque Better Auth user id
alias(alias)
reset()                      // on logout
group('organization', key, properties)
setConsent('granted' | 'denied' | 'unset')
flags                        // { get, loaded, subscribe }
```

PostHog owns product analytics and session replay. Sentry
(`@acme/observability`) owns errors and performance. See
[ADR 0013](../../docs/adr/0013-posthog-analytics.md).

## Entry points

| Import | What it is | SDK |
| --- | --- | --- |
| `@acme/analytics` | Event registry, sanitizer, consent store factory, sensitive routes, config parsing, types. No SDK. | none |
| `@acme/analytics/client` | `analytics`, `AnalyticsRoot` and the React hooks. Resolves to `client.web.tsx` on web and `client.native.tsx` on React Native through the `react-native` export condition. On web this is only the bus (below). | posthog-js (web), posthog-react-native (native) |
| `@acme/analytics/client/runtime` | Web only: `start()` and `<Root />` (page views). Imported from a lazy chunk, never up front. | posthog-js, after consent |
| `@acme/analytics/server` | `createServerAnalytics()` for verified backend events. | posthog-node |

The Expo app mounts `<AnalyticsRoot />` once in `apps/mobile/app/_layout.tsx`.
The Next.js app mounts its own `<AnalyticsHost />` (`apps/web/app/analytics.tsx`)
in the root layout. Screens call `analytics.capture(...)` directly.

### What loads when (web)

Every route pays first-load JS for analytics, so it is split in three:

1. Up front: `AnalyticsHost`, a few lines that `import()` the runtime after
   hydration. About 0.2 to 0.3 KB gzip on the shell routes. Routes whose
   screens call `analytics` also load the bus (`src/client/bus.ts`): the
   `analytics` proxy and the snapshot the hooks read.
2. After hydration, in one lazy chunk: config, the consent store, the facade,
   page views and the consent prompt (`apps/web/app/analytics-runtime.tsx`).
3. After consent: posthog-js.

Calls made before the runtime attaches are held (up to 100) and replayed in
order; the runtime then applies consent to them as usual, so a call made
before consent is still dropped. Until the runtime has read the stored
consent, `useAnalyticsStatus()` is `'starting'`, flags read `undefined` and
`useConsentPromptVisible()` is `false`. Keep the bus small and keep the lazy
chunk free of modules the shell also loads: Turbopack re-splits the shell's
first-load chunks around any module the two share, which costs more than the
module itself (`docs/analytics/posthog.md`, "Bundle cost").

## Environment

| Variable | Where | Default | Meaning |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | web, server | unset | Project API key (`phc_...`). Unset means analytics is off. |
| `NEXT_PUBLIC_POSTHOG_HOST` | web, server | `https://us.i.posthog.com` | Ingestion host. `https://eu.i.posthog.com` for an EU project, or your proxy path. |
| `EXPO_PUBLIC_POSTHOG_KEY` | native | unset | Project API key for the apps. |
| `EXPO_PUBLIC_POSTHOG_HOST` | native | `https://us.i.posthog.com` | Ingestion host for the apps. |
| `NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED` | web, server | `true` | New, optional. `false` treats `unset` consent as granted (opt-out regions). `denied` always blocks. |
| `EXPO_PUBLIC_ANALYTICS_CONSENT_REQUIRED` | native | `true` | New, optional. Same, for the apps. |
| `POSTHOG_SERVER_KEY` | server only | unset | New, optional. Project key of a separate PostHog project that only the backend writes to, for the verified `purchase_*` and `subscription_*` events. Unset falls back to `NEXT_PUBLIC_POSTHOG_KEY`, and `health()` reports `key: 'shared'`. Never in a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` variable. |
| `POSTHOG_SERVER_HOST` | server only | `NEXT_PUBLIC_POSTHOG_HOST` | New, optional. Ingestion host for `POSTHOG_SERVER_KEY`'s project. |
| `POSTHOG_PERSONAL_API_KEY` | your shell only | unset | New, optional. Only for `dashboards:provision --apply`. Never in an app env file. |
| `POSTHOG_PROJECT_ID` | your shell only | unset | New, optional. Numeric project id, for provisioning. |
| `POSTHOG_API_HOST` | your shell only | `https://us.posthog.com` | New, optional. App host for provisioning (not the `i.` host). |

A personal key (`phx_...`) in a public variable is refused with status
`error`, because it would ship in the client bundle.

### Server key

The public key ships in the web bundle, so anyone can send events into its
project, including look-alike `purchase_completed` or `subscription_*` events.
`createServerAnalytics()` therefore reads `POSTHOG_SERVER_KEY` (and
`POSTHOG_SERVER_HOST`) first, for a separate project that only the backend
writes to. Without it, server analytics still works on the shared public key,
and `health()` returns `{ key: 'shared', verifiedEventsTrustworthy: false }`
(plus one development warning). Revenue, executive and retention tiles built
on server-only events are trustworthy only with the separate key; their
descriptions say so, and `dashboards:provision` refuses a tile on server-only
events whose description does not. Provision those dashboards in the server
project. Funnels that join app events with server events can't span two
projects, so they are indicative only.

### Unconfigured

With no key, every call is a no-op, `useAnalyticsStatus()` returns
`'unconfigured'`, one development warning is printed, and no SDK is loaded.
Builds pass with no variables set.

## Consent

Consent is `granted`, `denied` or `unset`, stored by a small local store
(`src/core/store.ts`, `src/core/consent.ts`) in zustand `persist`'s format, so
earlier choices carry over (`localStorage` on web, a JSON file under the
document directory on native, key `atelier-analytics-consent`). Storage that
is blocked or unreadable reads as `unset`, never `granted`.

- Before consent the PostHog SDK is not loaded at all: no script, no `/flags`
  call, no cookie. Calls before consent are dropped, not queued. The current
  route is kept in memory and sent as the first view once consent is granted.
  Calls made while the SDK chunk loads after consent are queued (up to 100).
- `setConsent('granted')` loads the SDK once and opts in.
- `setConsent('denied')` opts out, stops replay and, on web, turns off flag
  requests (PostHog's opt-out alone does not stop `/flags`).
- The SDKs start opted out (`opt_out_capturing_by_default`, `defaultOptIn: false`),
  so nothing is sent if the facade is bypassed.

`useAnalyticsConsent()` returns `[consent, setConsent]`, and
`useConsentPromptVisible()` is true only when a key is set, consent is
required and nobody has answered. Two screens use them:

- The first-visit prompt, docked between the page and the tab bar, never over
  the page: `apps/web/app/consent-prompt.tsx` on web,
  `packages/app/screens/consent/ConsentPrompt.tsx` on native. "Don't share"
  and "Share usage data" are the same control side by side; either answer
  closes it for good.
- You > Analytics and privacy (`/account/privacy`,
  `packages/app/screens/account/PrivacyScreen.tsx`): one switch, and what is
  and is never collected. Change the lists there when the registry, the
  sanitizer or the SDK options change what is sent.

Both are replay-sensitive (`SENSITIVE_ROUTES` and `useSensitiveScreen`).
Design notes: `docs/design/mobbin/consent.md` and `docs/design/COPY.md`.

## Identity

Anonymous by default. `identify(userId)` takes the Better Auth user id and
refuses anything that looks like an email address, a phone number or free
text. `reset()` on logout. Person profiles are created for identified users
only (`person_profiles: 'identified_only'`).

The auth PR wires this: call `analytics.identify(session.user.id)` after
sign-in and `analytics.reset()` after sign-out. This package does not import
Better Auth.

## Events

The registry (`src/core/events.ts`) is an allowlist with a typed property
schema per event. Undeclared properties are dropped; a missing or mistyped
required property drops the event. The generated reference is
[docs/analytics/events.md](../../docs/analytics/events.md):

```sh
pnpm --filter @acme/analytics docs:events   # rewrite after changing the registry
```

The test suite fails when the doc is stale.

Each event has a `source`. `purchase_completed`, `purchase_refunded` and every
`subscription_*` event are `server`: the client capture type rejects them and
the client refuses them at runtime. The server sends them:

```ts
import { createServerAnalytics } from '@acme/analytics/server';

const analytics = createServerAnalytics({ dedupe: durableStore });
await analytics
  .forUser(userId, { consent: user.analyticsConsent })
  .capture('purchase_completed', { order_id, revenue_minor, currency, item_count, provider: 'stripe' }, { eventId: stripeEvent.id });
await analytics.shutdown(); // before the process or function exits
```

`eventId` is required. The capture claims it in a `DedupeStore` first and is
dropped if it was already claimed; a failed send gives it back. The PostHog
`uuid` is a UUID v5 of the `eventId`, so a retried webhook also sends the same
uuid. PostHog does not document deduplication on `uuid`, so the store is
what prevents double counting. The default store is in memory and per
process; serverless handlers must pass a durable one (for example a unique
constraint on the webhook event id). The billing PR provides it.

## Privacy

`sanitize.ts` is the one scrubber, used as `before_send` by posthog-js and
posthog-react-native and before every server capture. It drops:

- keys that name personal or payment data (email, phone, password, token,
  authorization, cookie, card, CVC, IBAN, account and routing numbers, SSN,
  addresses, postcodes, coordinates, names, billing, payment method);
- values that look like an email, phone number, Luhn-valid card number, JWT,
  bearer token, secret key or long opaque token, whatever the key;
- search text over 64 characters or holding contact data;
- every URL query parameter except campaign parameters (`utm_*`, `gclid`,
  `fbclid` and the like), plus the hash and any credentials.

Other text is capped at 200 characters, nesting at 3 levels, arrays at 50.
Autocapture, heatmaps, dead clicks, exception capture and performance capture
are off.

### Session replay

Web replay is off at init and starts only with consent, outside sensitive
routes and with no active sensitive hold. Inputs are masked, `[data-ph-mask]`
text is masked, `[data-ph-no-capture]`, `video` and `canvas[data-camera]` are
blocked, canvas recording and network headers and bodies are off.

Sensitive routes (`src/core/sensitive.ts`, typed with a reason: `auth`,
`payment`, `account`, `room-design`, `camera`) pause replay. A trailing `**`
covers a whole tree (`/account/**`, `/checkout/**`, `/spaces/**`). For anything
a route does not cover, a screen calls `useSensitiveScreen(active)`; the shared
`AuthPage` does, and the Native lab does while Camera Lab is open.

`$snapshot` events take their own `before_send` path
(`src/core/replay-events.ts`): dropped whole while the screen is sensitive,
otherwise passed through with only the page and request URLs scrubbed.

Mobile replay is off. See [docs/analytics/posthog.md](../../docs/analytics/posthog.md#session-replay).

## Flags

`analytics.flags` and `useFlagValue(key)` read PostHog flags. Use
`@acme/experimentation` for experiments and release toggles: it adds typed
variants, safe defaults and the rule that flags never decide entitlements,
authorization or prices.

## Dashboards

Ten dashboard definitions live in `dashboards/*.json`
([docs/analytics/dashboards.md](../../docs/analytics/dashboards.md)).

```sh
pnpm --filter @acme/analytics dashboards:provision           # dry run, sends nothing
POSTHOG_PERSONAL_API_KEY=phx_... POSTHOG_PROJECT_ID=12345 \
  pnpm --filter @acme/analytics dashboards:provision --apply # creates the missing ones
```

## Tests

```sh
pnpm --filter @acme/analytics test
```

Node's test runner covers the sanitizer, consent gating and persistence, the
bus (held calls, replay order, the prompt rule), flags after withdrawal, the
engine's registry checks and replay rules, the server adapter, the events
doc and the dashboard definitions. `src/core/capture.type-test.ts` holds compile-time
checks that `typecheck` runs.
