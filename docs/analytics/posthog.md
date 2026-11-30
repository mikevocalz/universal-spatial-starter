# PostHog

How the apps use PostHog for product analytics, page and screen views,
experiments and session replay. Code: [`packages/analytics`](../../packages/analytics/README.md)
and [`packages/experimentation`](../../packages/experimentation/README.md).
Decision: [ADR 0013](../adr/0013-posthog-analytics.md).

PostHog owns product analytics and session replay. Sentry owns errors,
crashes and performance, so PostHog's exception autocapture, web vitals and
React Native error tracking are all off.

## SDKs

| Package | Version | Used by | Docs |
| --- | --- | --- | --- |
| `posthog-js` | 1.455.4 | Next.js app | [Next.js](https://posthog.com/docs/libraries/next-js), [config](https://posthog.com/docs/libraries/js/config.md) |
| `posthog-react-native` | 4.87.3 | Expo app | [React Native](https://posthog.com/docs/libraries/react-native) |
| `posthog-node` | 6.2.0 | server code | [Node.js](https://posthog.com/docs/libraries/node) |
| `expo-application`, `expo-device`, `expo-file-system`, `expo-localization` | SDK 58 | Expo app | posthog-react-native's Expo peers: app version, device and locale properties, file persistence |

## Setup

1. Create a PostHog project in the region you want: US (`us.posthog.com`)
   or EU (`eu.posthog.com`, see
   [GDPR guidance](https://posthog.com/docs/privacy/gdpr-compliance.md)).
2. Copy the project API key (`phc_...`) into the deployment env:
   `NEXT_PUBLIC_POSTHOG_KEY` for web and server, `EXPO_PUBLIC_POSTHOG_KEY` for
   the apps (EAS env). Set `NEXT_PUBLIC_POSTHOG_HOST` / `EXPO_PUBLIC_POSTHOG_HOST`
   to `https://eu.i.posthog.com` for an EU project; the default is
   `https://us.i.posthog.com`.
3. In the project settings: turn off "Autocapture" and "Heatmaps" (the SDKs
   have them off too, but the remote toggles should agree), turn on session
   replay for web if you want it, and set the retention windows below.
4. Create the six experiments in PostHog Experiments with the keys and
   variants in `packages/experimentation/src/experiments.ts`.
5. Provision the dashboards (below).

With no key, the apps build and run with analytics off.

## Consent and what is sent before it

The SDK is not loaded before consent. On web, `posthog-js` is a separate
chunk fetched with `import()` after the person grants consent; on native the
client is constructed only then. So before consent there are no PostHog
requests, no `/flags` call and no PostHog cookie or storage.

PostHog's own opt-out stops capture but not feature flag requests
([data collection](https://posthog.com/docs/privacy/data-collection.md)). After a
withdrawal the web adapter also sets `advanced_disable_flags`.

### Flags after withdrawal (native)

posthog-react-native 4.87.3 has no switch to turn flag requests off on a live
client: `optOut()` stops capture only, and the flag fetch checks a `disabled`
flag that is fixed at construction (`@posthog/core` 1.69.2). The client
requests `/flags` only when it is constructed, on `identify`, `group` or a
person-property change, on a remote-config load, and on `reloadFeatureFlags()`;
its app-state handler only captures lifecycle events and flushes. After a
withdrawal the facade forwards none of those calls and reads flags from its
own cache, so no further flag request leaves the device; the next launch
does not construct the client at all. `facade.test.ts` ("after withdrawal
nothing that would make the SDK fetch flags reaches it") pins this. On a
later re-grant the adapter calls `optIn()` and then `reloadFeatureFlags()`.
Revisit when upgrading the SDK.

`*_ANALYTICS_CONSENT_REQUIRED=false` treats `unset` as granted, for markets
where analytics may run until someone opts out. `denied` always blocks.

The first-visit prompt and You > Analytics and privacy ask for and change
consent ([package README](../../packages/analytics/README.md#consent)).

PostHog derives country and city from the request IP. To drop the IP after
that lookup, turn on "Discard client IP data" in the project settings
([data collection](https://posthog.com/docs/privacy/data-collection.md)); the
privacy screen's "approximate location" line stays true either way.

## Bundle cost

Measured with the CI bundle job's commands (`docs/perf/scripts`) against the
foundation commit 0b4a77d.

- Web: first-load gzip per route grows by 0.15 to 0.8 KB: about 0.24 KB on
  the shell routes (the host component, the registry entry and the dock
  element), up to 0.8 KB on routes whose screens send events (the bus and
  hooks). Everything else arrives after hydration. Keep it that way: when
  the lazy chunk shared kit modules (`@acme/ui/tw`, `next/link`, zustand, the
  route registry) with the shell, Turbopack re-split the shell's first-load
  chunks and every route grew by 0.5 to 1.7 KB, far more than the modules
  themselves. That is why the web prompt is plain DOM with theme classes and
  takes the dock id and the privacy path as literals
  (`packages/app/screens/consent/consent-dock.test.ts` keeps them in step).
- Native: Hermes has no code splitting, so the SDK is in the main bundle.
  posthog-react-native and `@posthog/core` (with the Babel helpers and Expo
  modules they pull in) add 527,652 bytes to the iOS `.hbc` and 528,100 to
  the Android one (measured against a build with the package stubbed out).
  `apps/mobile/metro.config.js` resolves the package
  straight to its client module, which leaves out the provider, hooks, error
  boundary, mask view and surveys UI that the package entry pulls in and
  this code does not use: 75,068 bytes less on iOS, 78,536 on Android. The native prompt's
  buttons are drawn from `@acme/ui/tw` primitives in the kit's outline look,
  because the kit Button's corner-cut frame draws with Skia on native and
  would add about 280 KB.

## Identity and person profiles

- Anonymous until `identify(userId)` with the Better Auth user id (an opaque
  id; emails and phone numbers are refused). The shell's session effects
  (`packages/app/account/session-effects.ts`) call it after sign-in and call
  `reset()` after sign-out.
- A session that expired while the app was closed: the first confirmed
  signed-out read calls `resetIfIdentified()`, which resets only if this
  device last identified PostHog as someone. Neither SDK has a public way to
  ask whether its stored distinct id is identified (`_isIdentified` is
  internal in posthog-js and posthog-react-native), so the facade keeps the
  last identified id under `atelier-analytics-identified`, in the same
  storage as consent (localStorage on web, a JSON file on native). Signing in
  as a different account than that id resets before identifying. A pending or
  failed session read never resets.
- `person_profiles: 'identified_only'`: anonymous visitors get no person
  profile ([anonymous vs identified events](https://posthog.com/docs/data/anonymous-vs-identified-events.md)).
- No person properties are set by this PR. Anything set later goes through
  the same sanitizer.

## Page and screen views

- Web: `<AnalyticsHost />` in `apps/web/app/layout.tsx` loads the runtime,
  whose page-view component reads `usePathname()` and `useSearchParams()` inside its own
  `Suspense` boundary, so every route stays static under `cacheComponents` and
  `ensureStatic`. It sends one `$pageview` per navigation with the URL
  stripped to origin, path and campaign parameters. `capture_pageview` is
  off so the SDK does not send its own.
- Native: `<AnalyticsRoot />` in `apps/mobile/app/_layout.tsx` sends
  `posthog.screen()` with the expo-router route name (`/products/[slug]`, route
  groups removed) and the concrete path, on every route change. This is the
  manual tracking the expo-router setup needs: the SDK's screen autocapture
  does not cover expo-router ([React Native docs](https://posthog.com/docs/libraries/react-native)).
- Campaigns: the first web page view of a session carries `utm_*`, `gclid`,
  `gbraid`, `wbraid`, `fbclid`, `msclkid`, `ttclid`, `li_fat_id` and `twclid`
  from the landing URL, also registered for the session.

## Session replay

**Web:** on, consent permitting, through `posthog-js` (start and stop are
driven by the app, not by init). Inputs and `[data-ph-mask]` text are masked;
`[data-ph-no-capture]`, `video` and `canvas[data-camera]` are blocked; canvas
recording, network headers and bodies are off. Replay pauses on the routes in
`packages/analytics/src/core/sensitive.ts`: everything under `/account`
(sign-in, sign-up, password reset, privacy, membership), checkout, Studio+,
gift cards, orders, returns, find-order, settings, inbox, quotes,
consultations and their calls, room projects (`/spaces`), the configurator,
AR placement and immersive. It also pauses wherever a screen calls
`useSensitiveScreen()`; the shared `AuthPage` does, so every sign-in style
screen is covered whatever route hosts it. A test walks `NAV_REGISTRY` so a
new screen under those trees can't ship with replay on. See
[replay privacy](https://posthog.com/docs/session-replay/privacy.md).

posthog-js sends replay as `$snapshot` events through `before_send`
(`src/core/replay-events.ts`). While the screen is sensitive, at the time the
batch is sent, the whole batch is dropped, so a frame buffered just before
replay stopped never leaves. Otherwise the rrweb payload skips the general
property scrubber (which would cut it at depth 3) and only the URLs rrweb
carries in the clear are cut to origin, path and campaign parameters: the page
`href` in Meta events, `$url_changed` and `$pageview` custom events, and
network-plugin request names.

**Mobile: off** (`enableSessionReplay: false`). Reasons:

- Replay on React Native now needs the native module
  `@posthog/react-native-plugin` 2.x; `posthog-react-native-session-replay`
  1.6.x is deprecated and no longer receives native SDK updates
  ([React Native replay](https://posthog.com/docs/session-replay/installation/react-native)).
- The plugin is a legacy bridge module (`RCT_EXTERN_MODULE` and
  `NativeModules`), not a TurboModule. On Expo SDK 58 / React Native 0.88 with
  the New Architecture it would run through the interop layer, and this
  environment has no Xcode or Android SDK to build and run it, so its behavior
  is unverified.
- It also bundles native crash and error capture, which Sentry owns.
- Screenshot-based Android capture could record camera surfaces in Camera Lab
  and AR placement.

Turning it on later: add the plugin with a dev build, verify on both
platforms with the New Architecture, set `enableSessionReplay: true` in
`load-native.ts` with `maskAllTextInputs`, `maskAllImages` and
`maskAllSandboxedViews` (already set), keep the plugin's error tracking off,
and check camera screens stay out of recordings.

## Surveys

Off on native (`disableSurveys: true`): React Native surveys need
`PostHogSurveyProvider` mounted, plus `react-native-svg` and
`react-native-safe-area-context` (both already in the app), and the Metro
alias in `apps/mobile/metro.config.js` removed so the package entry, which
exports the provider, resolves again. Turn them on with
the screen that hosts one ([RN surveys](https://posthog.com/docs/surveys/installation/react-native.md)).

## Server events and deduplication

`@acme/analytics/server` sends `purchase_*` and `subscription_*` from
verified webhook handlers only. posthog-node runs with `flushAt: 1` and
`flushInterval: 0` and `captureImmediate`, and the handler awaits
`shutdown()` before it returns, as the
[Node.js guide](https://posthog.com/docs/libraries/node) recommends for
short-lived functions.

Every server event needs an `eventId` (the Stripe or RevenueCat event id).
It is sent as a UUID v5 `uuid`, so a retry carries the same uuid. We found no
PostHog documentation promising deduplication on `uuid` (the
[ingestion pipeline](https://posthog.com/docs/how-posthog-works/ingestion-pipeline.md)
page does not say so),
so the adapter also claims the id in a `DedupeStore` and drops repeats. The
default store is per process; serverless handlers pass a durable one.

## Retention

Set these in PostHog, not in code:

| Data | Setting | Recommended |
| --- | --- | --- |
| Events | Organization settings, events retention ([docs](https://posthog.com/docs/data/events-retention.md#how-to-customize-your-retention-period)) | 13 months, so year-over-year dashboards work. PostHog deletes older events in a monthly cleanup, so data can outlive the window by about two months. |
| Session recordings | Project replay settings ([docs](https://posthog.com/docs/session-replay/recording-retention.md)) | 30 days |
| Persons | Delete on account deletion through the API ([data deletion](https://posthog.com/docs/privacy/data-storage#data-deletion)) | The account deletion flow (auth PR) deletes the person by distinct id. |

Overview: [data storage and deletion](https://posthog.com/docs/privacy/data-storage.md).

## Reverse proxy (opt-in)

Ad blockers drop requests to `*.posthog.com`. A first-party path fixes that,
with the rewrites from
[PostHog's Next.js proxy guide](https://posthog.com/docs/advanced/proxy/nextjs.md).
Not enabled here. To turn it on, add to `apps/web/next.config.ts`:

```ts
skipTrailingSlashRedirect: true,
async rewrites() {
  return [
    { source: '/ingest/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
    { source: '/ingest/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
    { source: '/ingest/:path*', destination: 'https://us.i.posthog.com/:path*' },
  ];
},
```

Then set `NEXT_PUBLIC_POSTHOG_HOST` to the site origin plus the path (for
example `https://shop.example/ingest`: `resolveAnalyticsConfig` takes only
absolute https hosts), and add `ui_host: 'https://us.posthog.com'` to the
init options in `load-web.ts` so toolbar links still open PostHog. Use the
`eu` hosts for an EU project. Server events keep the direct host.

## Dashboards

[dashboards.md](dashboards.md). Events: [events.md](events.md).
