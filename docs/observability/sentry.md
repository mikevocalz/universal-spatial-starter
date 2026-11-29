# Sentry setup

ATELIER reports crashes, handled errors, traces, profiles (native) and release health to Sentry. The code lives in `packages/observability` ([README](../../packages/observability/README.md)); the reasons are in [ADR 0017](../adr/0017-sentry-observability.md). Nothing in this repo creates anything in a Sentry account: every step below that touches sentry.io is done by a person.

Official guides this setup follows:

- Expo: https://docs.sentry.io/platforms/react-native/manual-setup/expo/
- Next.js: https://docs.sentry.io/platforms/javascript/guides/nextjs/ and https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
- Expo source maps (native builds and Expo Updates): https://docs.sentry.io/platforms/react-native/guides/expo/sourcemaps/uploading/expo/
- Expo Router tracing: https://docs.sentry.io/platforms/react-native/guides/expo/tracing/instrumentation/expo-router/
- Next.js source maps: https://docs.sentry.io/platforms/javascript/guides/nextjs/sourcemaps/
- Next.js tunneling: https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/tunneling/
- Mobile releases: https://docs.sentry.io/platforms/react-native/guides/expo/releases/
- Data management: https://docs.sentry.io/platforms/react-native/guides/expo/data-management/
- Sentry CLI: https://cli.sentry.dev/

## Versions

| Package | Version | Runtime |
| --- | --- | --- |
| `@sentry/react-native` | 8.28.1 | iOS, Android, Quest, PICO, Expo web |
| `@sentry/nextjs` | 11.20.0 | Next.js browser, Node.js and edge |

One SDK per runtime; no `@sentry/node` or `@sentry/browser` beside them. `@sentry/react-native` is the newest 8.28.x because Expo SDK 58 names `~8.28.1` ([DEPENDENCIES-HELD](../DEPENDENCIES-HELD.md)). `@sentry/nextjs` 11 supports Next.js 16 with Turbopack: `withSentryConfig` adds its build-time values through Turbopack loader rules and uploads source maps after the production compile. The static build (`cacheComponents`, `ensureStatic = 'navigation'`) still passes with it, with and without a DSN.

## 1. Create the projects (once, by hand)

In Sentry, create one organization (or use the existing one) and two projects:

- `atelier-mobile`, platform React Native.
- `atelier-web`, platform Next.js.

Copy each project's DSN. Create an organization auth token with the `project:releases` and `org:read` scopes (Settings, Auth Tokens) for source map and debug file upload.

## 2. Set the variables

| Variable | EAS (mobile) | Vercel (web) |
| --- | --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | `atelier-mobile` DSN, per environment | — |
| `NEXT_PUBLIC_SENTRY_DSN` | — | `atelier-web` DSN (Production and Preview) |
| `SENTRY_DSN` | — | Optional: same DSN, server only |
| `SENTRY_ORG`, `SENTRY_PROJECT` | org slug, `atelier-mobile` | org slug, `atelier-web` |
| `SENTRY_AUTH_TOKEN` | EAS secret (`eas env:create --visibility secret`) | Vercel env var, Sensitive |
| `APP_ENV` | set by profile (`preview` = staging, `production`) | derived from `VERCEL_ENV` unless set |

Rules: the auth token is a build secret only. It is never committed, never prefixed `EXPO_PUBLIC_` or `NEXT_PUBLIC_`, and never passed to the Expo plugin (the plugin would write it into `ios/sentry.properties`). The DSN is public by design. Locally, put DSNs in `.env.local` only if you want local events; without them Sentry stays off and the console shows one warning per runtime in development.

Optional tuning (see the README's sampling table): `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE`, `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACES_SAMPLE_RATE`.

## 3. What is wired

Mobile (`apps/mobile`):

- `app.config.ts`: the `@sentry/react-native/expo` plugin with `organization` and `project` from the environment, and `disableAutoUpload` when `SENTRY_AUTH_TOKEN` is absent, so local and CI native builds do not fail on the upload step.
- `metro.config.js`: `getSentryExpoConfig` (debug IDs in bundles, server-only Sentry modules kept out of native) with `includeWebReplay: false` and `includeWebFeedback: false`. The repo's resolver (vendored React Navigation, culori) runs first and falls back to Sentry's; Uniwind stays the outermost wrapper.
- `app/_layout.tsx`: `initSentry()` at module scope; `expoRouterIntegration({ enableTimeToInitialDisplay })` for navigation spans, slow and frozen frames and time to initial display (both off in Expo Go); app start is measured by the SDK; the default export is wrapped with `Sentry.wrap`; `ErrorBoundary` is the branded `RecoveryScreen` wrapped with `wrapExpoRouterErrorBoundary`; a `route` tag follows `useSegments()`.

Web (`apps/web`):

- `instrumentation-client.ts`: the browser boot (`src/sentry/next-client.ts`). With a DSN it marks the hub `loading`, buffers uncaught errors and starts loading the browser SDK after the page's `load` event (a separate ~60 KB gzip chunk, outside first-load JS); it forwards `onRouterTransitionStart`. Web Vitals and the pageload span still come from `browserTracingIntegration`: its observers read buffered performance entries and the pageload span starts at `timeOrigin`. Errors before the SDK loads are buffered (10 uncaught, 25 `captureDomainError`). Without a DSN it compiles to nothing.
- `instrumentation.ts`: `register()` loads `sentry.server.config.ts` (Node) or `sentry.edge.config.ts` (edge); `onRequestError` forwards to `captureRequestError`.
- `app/error.tsx`: a lazy import of `app/recovery-view.tsx`, the branded recovery screen with a retry (`reset`) that reports through `captureBoundaryError` with Next's `digest`.
- No custom `global-error.tsx`. When the root layout throws, Next's built-in global error page takes over (as before this integration) and Next reports the error with `window.reportError`: the boot's early-error buffer or the SDK's global error handler captures it. The same happens when `recovery-view`'s chunk cannot load (offline). Root-layout errors during server rendering reach `onRequestError`. A custom one would cost every route about 540 bytes gzip of first-load JS (its document, fonts and a fallback, on top of the built-in one Next always ships), more than `/` had to spare.
- `next.config.ts`: only when a DSN is set, `withSentryConfig` with org, project and token from the environment, `release.name` matching the runtime release, `widenClientFileUpload`, `bundleSizeOptimizations` (debug statements and Session Replay code removed). Without `SENTRY_AUTH_TOKEN`, source maps are disabled entirely; with it they are uploaded and then deleted from the output (`deleteSourcemapsAfterUpload`), so the site never serves them. The route manifest (navigation spans named `/products/:slug`, not by URL) is built here and inlined into the SDK chunk instead of first-load JS (see "Bundle size").

Session Replay is off everywhere. PostHog owns replay (ADR 0017).

### Bundle size

Next ships `error.tsx` and `instrumentation-client.ts` in every route's first-load JS, so each holds only what must run before first paint. Measured with `docs/perf/scripts/web-sizes.mjs` on Linux against `main` (0b4a77d), gzip per route:

| Build | Added to every route |
| --- | --- |
| No DSN (CI) | 437 bytes: `error.tsx`'s lazy loader, in a chunk of its own |
| With a DSN | 884 bytes: the above, the DSN, the boot (`loading` mark, early-error buffer, SDK loader) |

`/immersive` also carries the hub, because it reports from its own code: +883 without a DSN, +1,427 with one. `/` gains 254 bytes less than the other routes: `ShowcaseScreen` now requires its `demos` prop, so the demo list, which the page already loads on the server, is no longer bundled as a client default (+183 / +630).

What keeps it there:

- The SDK, the hub's helpers, the scrubber, sampling and runtime info load with the SDK chunk (`next-browser-sdk.ts`). The boot imports only `src/boot.ts`; a hub created later starts from the boot's status.
- `NEXT_PUBLIC_SENTRY_DSN` is inlined even when empty, so without a DSN the boot is dead code and no SDK chunk is emitted; `withSentryConfig` is not applied either.
- `routeManifestInjection: false`: `withSentryConfig` would inject the manifest into `instrumentation-client`, growing with every dynamic route. `next.config.ts` builds it with the SDK's scanner and inlines it as `NEXT_PUBLIC_SENTRY_ROUTE_MANIFEST`, read only by the SDK chunk. The scanner is an internal file of `@sentry/nextjs`; if a Sentry upgrade moves it, the build warns and navigation spans keep their URLs (Sentry groups URL names itself). Check it on each Sentry upgrade.
- `error.tsx`, `RecoveryScreen.web.tsx` and the recovery view opt out of the React Compiler (`'use no memo'`): they render once.
- No custom `global-error.tsx` (see the wiring above); Next always ships its built-in one, and a custom one adds to it.

## 4. Releases and deploys

Release names, the same in the SDK and on upload:

- Native: `<bundle id>@<version>+<build>`, `dist` = build number, for example `dev.spatialstarter.app@0.1.0+42`. This is also the native SDK's own default.
- Web and server: `atelier-web@<version>+<first 12 characters of the commit>`.

### EAS Build (iOS, Android, Quest, PICO)

1. With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` set for the build profile, `eas build` runs the plugin's Xcode and Gradle steps: the release is created and the JS source map, iOS dSYMs and Android mapping and native symbols are uploaded.
2. Record the deploy once the build is submitted or rolled out:

   ```sh
   npx sentry-cli releases finalize "dev.spatialstarter.app@0.1.0+42"
   npx sentry-cli deploys new --release "dev.spatialstarter.app@0.1.0+42" -e production
   ```

   `-e` is `staging` for the `preview` profile. Quest and PICO builds are Android flavors of the same app id, so they share the Android release; their events carry the `device.xr` tag.

### EAS Update

`expo-updates` is not installed in this starter, so there are no OTA bundles yet. When it is added: the SDK tags events with the update automatically (the `ota_updates` context), and each update's bundles need their source maps uploaded after `eas update`:

```sh
npx eas update --branch production --message "..."   # writes dist/
npx @sentry/expo-upload-sourcemaps dist
```

### Vercel (web)

1. With the variables set, `next build` on Vercel creates the release `atelier-web@<version>+<sha>`, uploads the client and server source maps, deletes them from the output, and finalizes the release.
2. Record the deploy after the deployment is live (a Vercel deploy hook, or a CI step):

   ```sh
   npx sentry-cli deploys new --release "atelier-web@0.1.0+$(echo "$VERCEL_GIT_COMMIT_SHA" | cut -c1-12)" -e production
   ```

   Use `-e staging` for Preview deployments. To attach commits, run `npx sentry-cli releases set-commits "<release>" --auto` after connecting the GitHub repository in Sentry.

## 5. Ad blockers

No tunnel is configured. Ad blockers drop some browser events; native and server are unaffected. If the loss matters, follow the tunneling guide above: in 11.x set `tunnel: true` in `Sentry.init` and add `serveTunnelIntegration` on the Node side (the `tunnelRoute` build option is deprecated). The browser options live in `packages/observability/src/sentry/next-browser-sdk.ts`.

## 6. Call sites

Reported now (code on `main`):

| Domain | Where | What |
| --- | --- | --- |
| `spatial.webgpu` | `packages/ui/gpu/gpu-store.ts` | Device or TypeGPU creation failed after an adapter was found; device lost. Tags `device.webgpu`. |
| `spatial.skia` | `packages/ui/skia-wasm/SkiaWasmCanvas.web.tsx`, `packages/ui/backgrounds/SkiaWebGate.tsx` | skia-wasm init, draw or device-loss fallbacks (not "no WebGPU"); CanvasKit scene load failures. |
| `spatial.xr` | `apps/mobile/src/xr/enter-immersive.android.ts`, `packages/spatial/SpatialViroExperience.native.tsx` | PICO immersive entry failed (falls back inline); Viro native modules missing. Tags `device.xr`, `device.viro`. |
| `assets.3d` | `packages/ui/three/ThreeCanvas.tsx`, `packages/spatial/useRiveBytes.native.ts`, `packages/spatial/rive/RivePanel.native.tsx` | three.js backend start (in a `three.start` span) and render failures; Rive bytes, file, view-model and contract failures. |
| tags | `packages/ui/device-capabilities.native.ts` | `device.foldable`, `device.tablet`, `device.headset` from the existing native capability module. |

To be called by the PRs that add these features (they do not exist on `main` yet):

| Domain | Call it at |
| --- | --- |
| `auth` | Better Auth sign-in, sign-up, session refresh and sign-out failures; `setObservabilityUser(user.id)` after sign-in and `setObservabilityUser(null)` on sign-out. |
| `products` | Catalog and product fetches that fail or return malformed data. |
| `cart` | Add, remove, quantity and cart sync failures. |
| `checkout.stripe` | Payment sheet or Checkout session creation and confirmation failures. Pass the Stripe error `code` and `type`, never the object. |
| `purchase.revenuecat` | Purchase, restore and offerings failures. Pass the `PURCHASES_ERROR_CODE`, never CustomerInfo. |
| `entitlements.sync` | Server-to-client entitlement reconciliation mismatches and failures. |
| `payload` | Payload CMS fetch, hook and access-control failures. |
| `neon` | Database connection and query failures (with the DB tracing below). |
| `webhooks` | Stripe and RevenueCat webhook verification and handler failures: the event `type` and `id` only, never the body or signature. |
| `spatial.room` | Room capture and plane measuring failures when room capture lands. |

### Database tracing (Neon and Payload PR)

`@sentry/nextjs` 11 on Node includes `postgresIntegration` by default, which traces `pg` 8.x queries. For `postgres.js`, wrap the client with `Sentry.instrumentPostgresJsSql(sql)`. Drizzle has no integration of its own: trace the driver under it (`pg` or `postgres.js`). Keep `dataCollection.databaseQueryData` off (already set) so query parameters are not recorded. The PR that adds Neon or Payload enables this in `packages/observability/src/sentry/next-server.ts`.

## 7. Native crashes and server-side scrubbing

The scrubber in `packages/observability/src/scrub.ts` runs inside the JS SDKs. Native crash events (iOS, Android, Quest, PICO) are built and sent by the native SDKs on the next launch and never pass through `beforeSend` or `beforeBreadcrumb`. What the app does about that:

- `enableNetworkBreadcrumbs: false` (iOS, @sentry/react-native 8.28.1 passes it to sentry-cocoa): the native SDK no longer records a breadcrumb per `NSURLSession` request, so native crash events carry no request URLs.
- `enableNetworkEventBreadcrumbs: false` (Android): no connectivity-change breadcrumbs. Android records per-request HTTP breadcrumbs only through the Sentry Android Gradle plugin's OkHttp integration, which this app does not enable (`experimental_android` is unset in `app.config.ts`).
- Screenshots and view hierarchies are off, and `sendDefaultPii` is false.

The limit that remains: anything else the native SDKs attach on their own (system-event breadcrumbs, device context, native log breadcrumbs) is sent unscrubbed by our code. Sentry's server-side Advanced Data Scrubbing is the backstop for that, and for any SDK path the client hooks miss. Set it up in each project (mobile, web) under **Project Settings > Security & Privacy**.

1. Turn on **Data Scrubber**, **Use Default Scrubbers** and **Prevent Storing of IP Addresses**.
2. **Additional Sensitive Fields**: `token`, `access_token`, `refresh_token`, `id_token`, `code`, `state`, `otp`, `api_key`, `email`, `card`, `cvc`, `cvv`, `client_secret`, `iban`, `account_number`, `routing_number`.
3. **Advanced Data Scrubbing** rules (method, data type, selector), from https://docs.sentry.io/security-legal-pii/scrubbing/advanced-datascrubbing/:

| Covers | Rule |
| --- | --- |
| Auth headers | `[Remove] [Anything] from [$http.headers.authorization \|\| $http.headers.proxy-authorization \|\| $http.headers.x-api-key \|\| $http.headers.x-auth-token \|\| $http.headers.stripe-signature \|\| $http.headers.x-revenuecat-signature]` |
| Cookies | `[Remove] [Anything] from [$http.cookies \|\| $http.headers.cookie \|\| $http.headers.set-cookie]` |
| Request bodies | `[Remove] [Anything] from [$http.data]` |
| `token`, `code` and similar in URLs, breadcrumbs and messages | `[Replace] [Regex Matches] from [$string]`, regex `(?i)(?:^\|[?&#;\s])(?:[a-z_]*token\|code\|state\|otp\|key\|api_key\|session[a-z_]*\|password)=([^&#\s;]+)`, with **Only replace first capture match** on |
| Credentials in URLs | `[Replace] [Auth in URLs] from [$string]` |
| `email` | `[Replace] [Email Addresses] from [$string]` and `[Remove] [Anything] from [$user.email \|\| $user.username \|\| $user.ip_address]` |
| Payment fields | `[Replace] [Credit Card Numbers] from [$string]` and `[Remove] [Anything] from [**.card \|\| **.card_number \|\| **.cvc \|\| **.cvv \|\| **.client_secret \|\| **.payment_method \|\| **.iban \|\| **.account_number \|\| **.routing_number]` |
| Passwords | `[Remove] [Password Fields] from [**]` |
| Native breadcrumb URLs (belt and braces) | `[Remove] [Anything] from [$breadcrumb.data.'http.query' \|\| $breadcrumb.data.'http.fragment']` |
| Frame variables | `[Remove] [Anything] from [$frame.vars]` |

Selectors use the documented aliases (`$http` for `request`, `$breadcrumb` for `breadcrumbs.values.*`, `$frame`, `$user`); a quoted key such as `'http.query'` is needed because the key holds a dot. Check a rule against a recent event with the page's event-preview before saving it. These rules are settings in sentry.io, so a person applies them; nothing in this repo changes them.
