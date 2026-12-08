# Environments and variables

**Nothing is required to run the storefront.** The web app, the native app and Storybook all boot with an empty environment. The backend (Payload and Better Auth at `/payload-api`, the admin, and Medusa) needs a local Postgres; see [Backend](BACKEND.md). This page covers the three environments, where values live in each, and every variable the stack reads today or will read in later waves.

## The three environments

| `APP_ENV` | Used for | Web (Vercel) | Native (EAS) | Local file you fill in |
| --- | --- | --- | --- | --- |
| `development` (default) | Your machine | — | `development` profile | `.env.local` |
| `staging` | Internal testing on real infrastructure | Preview deployments | `preview` profile (internal distribution) | `.env.staging.local` |
| `production` | Customers | Production deployment | `production` profile (stores) | `.env.production.local` |

Each environment has a committed template at the repository root with every variable and safe placeholder values:

- [`.env.example`](../.env.example) (development)
- [`.env.staging.example`](../.env.staging.example)
- [`.env.production.example`](../.env.production.example)

```bash
pnpm env:init              # .env.example            → .env.local
pnpm env:init staging      # .env.staging.example    → .env.staging.local
pnpm env:init production   # .env.production.example → .env.production.local
```

`env:init` never overwrites a file you already have. The `.local` files are gitignored, and CI fails if any `.env` file other than a template is committed.

> [!WARNING]
> Staging and production secrets belong in the host, not in a file: [Vercel environment variables](https://vercel.com/docs/environment-variables) for the web, [EAS environment variables](https://docs.expo.dev/eas/environment-variables/) for native builds. Keep a local staging or production file only to build against that environment from your machine.

## How values are loaded

Both apps call [`tooling/env.mjs`](../tooling/env.mjs) before they start: `apps/web/scripts/next.mjs` before Next.js, and `apps/mobile/app.config.ts` when Expo reads the config. It picks the environment, then reads files from the **repository root**, first match wins:

1. `.env.<APP_ENV>.local`
2. `.env.<APP_ENV>`
3. `.env.local` (development only)
4. `.env`

`apps/admin-vite` reads only the root `.env` and `.env.local` (Node's `--env-file-if-exists` in its `dev` and `preview` scripts), and `apps/medusa` reads its own `apps/medusa/.env`; on a host, both take their values from the host.

A variable already set in the shell or by the host is never replaced, so `APP_ENV=staging FOO=bar pnpm build:web` and the values Vercel or EAS inject always win. Values are read literally; `$OTHER_VAR` is not expanded.

When `APP_ENV` is not set, it follows the host: Vercel Production and the EAS `production` profile mean `production`; Vercel Preview and the EAS `preview` profile mean `staging`; anything else is `development`. `apps/mobile/eas.json` also sets `APP_ENV` and the matching EAS `environment` on each profile. On Vercel, setting `APP_ENV` explicitly for Preview and Production is optional but makes the choice visible.

Turborepo passes `APP_ENV`, `VERCEL_ENV` and `EAS_BUILD_PROFILE` through to every task and includes them in its cache key (`globalEnv` in [`turbo.json`](../turbo.json)), so `pnpm build` infers the same environment as a direct app build. The root `.env*` files are build inputs, so changing one rebuilds too.

> [!WARNING]
> Anything prefixed `EXPO_PUBLIC_` or `NEXT_PUBLIC_` is inlined into the client bundle and readable by anyone who has the app. Never put a server secret behind those prefixes.

## Variables the starter reads today

### URLs and flags

| Variable | Read in | What it does |
| --- | --- | --- |
| `APP_ENV` | `tooling/env.mjs` | `development`, `staging` or `production`. Picks the env files |
| `ATELIER_LABS` | `apps/web/lib/labs.ts` | `1` keeps the Starter labs on in a production web build. Labs are always on in development |
| `NEXT_PUBLIC_SITE_URL` | `packages/payload` (Better Auth) | The storefront's public URL. Better Auth trusts it as an origin |
| `EXPO_PUBLIC_APP_URL` | Not read yet | The URL the native app links back to |

### Spatial and headsets (`apps/mobile`)

| Variable | Needed for | Notes |
| --- | --- | --- |
| `EXPO_PUBLIC_REACTVISION_API_KEY` | Viro rooms and replication (co-location) | Client-side project credential from [ReactVision](https://reactvision.xyz/), passed to the `@reactvision/react-viro` config plugin at prebuild. Every screen works without it |
| `EXPO_PUBLIC_REACTVISION_PROJECT_ID` | Same | |
| `EXPO_PUBLIC_REACTVISION_ENDPOINT` | Same | Defaults to `https://platform.reactvision.xyz` |
| `EXPO_PUBLIC_META_QUEST_APP_ID` | Quest builds that use platform services | Falls back to `META_QUEST_APP_ID`. From the [Meta Horizon developer dashboard](https://developers.meta.com/horizon/manage/) |
| `PICO_APP_ID` | **Any `picoDebug` build you install on a headset** | PICO OS shows an entitlement dialog and quits without a real id. The build itself succeeds without one, which is how CI builds it. From the [PICO developer platform](https://developer.picoxr.com/) |

### Build and tooling

| Variable | What it does | Read in |
| --- | --- | --- |
| `NEXT_DIST_DIR` | Writes a Next build somewhere other than `.next`, so a second build does not replace the one being served. Must stay inside `apps/web` | `apps/web/next.config.ts` |
| `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH`, `EXPO_UNSTABLE_TREE_SHAKING` | Expo tree shaking for production bundles. Already `1` in `apps/mobile/metro.config.js`, `eas.json` and CI | `apps/mobile/metro.config.js` |
| `RIVE_RUNTIME_IOS_VERSION` | Overrides the RiveRuntime pod version | `apps/mobile/plugins/withNitroV1Pods.js` |
| `STORYBOOK_TREEMAP` | Path for a bundle treemap of the Storybook build | `apps/storybook/.storybook/main.ts` |
| `EXPO_MODULES_SCAN_TIMEOUT_MS` | Raises the autolinking scan timeout on slow disks | `patches/expo-modules-autolinking@58.1.0.patch` |

## Analytics and error monitoring

The owner chose [PostHog](https://posthog.com/) for product analytics and [Sentry](https://sentry.io/) for error monitoring (2026-11-29). Sentry is built: `packages/observability` wires it into web, the web server and the native apps, and [docs/observability/sentry.md](observability/sentry.md) has the setup. PostHog is built in `packages/analytics` ([docs/analytics/posthog.md](analytics/posthog.md)). With no key or DSN set, both stay off. `APP_ENV` is the Sentry `environment` and picks the sampling defaults, so there is no separate variable for it.

| Variable | Read by | Secret | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | Web | No | Project API key (starts `phc_`). Host `https://us.i.posthog.com` or `https://eu.i.posthog.com`. [Next.js guide](https://posthog.com/docs/libraries/next-js) |
| `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` | iOS, Android, Quest, PICO | No | Same project key. [React Native guide](https://posthog.com/docs/libraries/react-native) |
| `POSTHOG_SERVER_KEY`, `POSTHOG_SERVER_HOST` | Server events (`@acme/analytics/server`: `purchase_*`, `subscription_*`) | Server-only | Key of a separate project only the backend writes to. Empty, the server falls back to `NEXT_PUBLIC_POSTHOG_KEY` and the admin Health view reports a shared key, since anyone holding the public key could send look-alike revenue events. [Node.js guide](https://posthog.com/docs/libraries/node) |
| `POSTHOG_PROJECT_ID`, `POSTHOG_REGION` | Admin Health view (`packages/payload/src/admin/providers.ts`) | No | The numeric project id and `eu` for the EU cloud (empty is `us`). Only build the dashboard link |
| `NEXT_PUBLIC_SENTRY_DSN` | Web (browser and server) | No | DSN of the `atelier-web` project. Without it, Sentry is left out of the web build. [Next.js guide](https://docs.sentry.io/platforms/javascript/guides/nextjs/) |
| `EXPO_PUBLIC_SENTRY_DSN` | Native apps | No | DSN of the `atelier-mobile` project. [Expo guide](https://docs.sentry.io/platforms/react-native/manual-setup/expo/) |
| `SENTRY_DSN` | Web server and edge | No | Optional. Falls back to `NEXT_PUBLIC_SENTRY_DSN` |
| `SENTRY_ORG`, `SENTRY_PROJECT` | Builds (source-map and debug-file upload) | No | Org slug, and `atelier-web` on Vercel or `atelier-mobile` in EAS |
| `SENTRY_AUTH_TOKEN` | Builds (source-map and debug-file upload) | **Yes** | Scopes `project:releases` and `org:read`. Set it in Vercel as Sensitive and as an EAS secret only. Without it, the upload step is skipped. [Auth tokens](https://docs.sentry.io/account/auth-tokens/) |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACES_SAMPLE_RATE`, `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE` | Browser, web server, native | No | Optional, 0 to 1. Empty keeps the default: 1.0 in development, 0.5 in staging, 0.1 in production. [Sampling](../packages/observability/README.md#sampling) |

Use a separate PostHog project and separate Sentry projects for production, so staging traffic never mixes with customer data.

## Payload and Better Auth

[`packages/payload`](../packages/payload) reads these. Both `apps/web` (for the storefront) and `apps/admin-vite` (for the admin) serve its API at `/payload-api`, so both hosts need them. Every one is server-only unless its name starts with `EXPO_PUBLIC_`; [Backend](BACKEND.md) covers setup.

| Group | Variables | Development | Staging and production |
| --- | --- | --- | --- |
| Database | `DATABASE_URL` | Local Postgres, already set in `.env.example` | The pooled string of that environment's [Neon branch](https://neon.com/docs/introduction/branching) (host ends in `-pooler`). Migrations use the direct string; see [Backend](BACKEND.md) |
| Payload | `PAYLOAD_SECRET`, `PAYLOAD_PUSH` | Secret optional. `PAYLOAD_PUSH=true` pushes schema without a migration | Secret required (`openssl rand -base64 32`). `PAYLOAD_PUSH=true` is refused |
| Better Auth | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, `AUTH_NATIVE_APP_ORIGIN`, `AUTH_REQUIRE_EMAIL_VERIFICATION` | Secret optional. URL defaults to `http://localhost:3000` | Secret required, URL must be https. `AUTH_NATIVE_APP_ORIGIN` defaults to `spatialstarter://` and must match the app scheme |
| Admin | `ADMIN_URL`, `ADMIN_SEED_PASSWORD` | `ADMIN_URL` defaults to `http://localhost:5174`. Set `ADMIN_SEED_PASSWORD` only for one `seed:admin` run that creates an account | `ADMIN_URL` is `apps/admin-vite`'s public origin. Never leave `ADMIN_SEED_PASSWORD` set |
| Medusa link | `MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`, `MEDUSA_ADMIN_URL`, `MEDUSA_REGION_ID` | Optional. Unset, the customer link answers 503 and the product's "Price and stock" panel says Medusa is not connected | Medusa's server origin and the web channel's `pk_` key, which is public by design. `@acme/commerce` takes the same names on the server, with `MEDUSA_REGION_ID` for the pricing region (empty is Medusa's default), but nothing calls it yet, so `MEDUSA_REGION_ID` is not read today |
| Email (Resend) | `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | Optional | A key per environment. [Resend API keys](https://resend.com/docs/dashboard/api-keys/introduction) |
| Apple sign-in | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER` | Off until set | [Apple service ids](https://developer.apple.com/account/resources/identifiers/list/serviceId) |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID` | Off until set | [Google credentials](https://console.cloud.google.com/apis/credentials) |
| Native sign-in (`apps/mobile`, public) | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_PASSKEY_RP_ID` | Empty hides the Google and passkey buttons on native | The same Google client ids as the server's. The passkey domain must serve `apple-app-site-association` and `assetlinks.json` for the app |
| Stripe customers ([ADR 0015](adr/0015-commerce-and-stripe-boundary.md)) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOKS_SIGNING_SECRET`, `STRIPE_CREATE_CUSTOMER_ON_SIGN_UP`, `STRIPE_ALLOW_LIVE_MODE` | Optional; set the key and the signing secret together. Test-mode keys only (`sk_test_` or a restricted `rk_test_`); a live key keeps Stripe off | The same Stripe account and mode as Medusa's key. The signing secret is the one for `/payload-api/auth/stripe/webhook`, which takes `customer.*` events only. A live key needs `STRIPE_ALLOW_LIVE_MODE=true`. `STRIPE_CREATE_CUSTOMER_ON_SIGN_UP=true` creates the customer at sign-up instead of at the first checkout. [Stripe API keys](https://docs.stripe.com/keys), [webhooks](https://docs.stripe.com/webhooks) |
| RevenueCat ([ADR 0016](adr/0016-entitlements-and-billing-sync.md)) | `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_HEADER`, `REVENUECAT_ALLOW_SANDBOX` | Optional; set the key and the header together. Unset, the webhook answers 503 and every user reads `none`. Sandbox purchases count unless `NODE_ENV` is production | A v1 secret key (`sk_`) that reads subscribers back, and the exact `Authorization` value (32 characters or more) set on the webhook to `/payload-api/webhooks/revenuecat`. `REVENUECAT_ALLOW_SANDBOX` is `true` or `false`; empty is false under `NODE_ENV=production`, so staging sets `true` and production leaves it empty. [Secret API keys](https://www.revenuecat.com/docs/projects/authentication), [webhooks](https://www.revenuecat.com/docs/integrations/webhooks) |
| Admin Health links | `REVENUECAT_PROJECT_ID` (with the Sentry and PostHog ids above) | Optional | Only build the Health view's dashboard links; nothing else reads them |
| Admin Health: notifications | `MEDUSA_BACKEND_URL`, `MEDUSA_ADMIN_API_KEY` (the quotes key) | Optional. Unset, the Twilio, Resend and Expo push rows say Can’t check | Health asks Medusa's `GET /admin/notifications/health` whether each notification channel can send. The channel settings themselves (`TWILIO_*`, `RESEND_API_KEY`, `BUSINESS_NOTIFICATION_*`, `EXPO_ACCESS_TOKEN`) belong to Medusa's own file, below |
| Read-only preview media | `ATELIER_PREVIEW_READ_ONLY_MEDIA` | Off | Set to `1` on a Vercel preview with an isolated database and no Bunny credentials to browse the staff dashboard. Media and model records reject writes until a complete preview storage configuration is supplied. |
| Media (Bunny) | `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL` | Off until set | Zone, password and CDN URL required; a zone per environment. [Bunny Storage API](https://docs.bunny.net/reference/storage-api) |

Staging builds run with `NODE_ENV=production`, so staging gets the production checks. In production `ADMIN_URL` has no default. In every environment, Payload refuses to start if a server-only value sits under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name, and a test fails if any file names a public database variable.

## Commerce (`packages/commerce`)

The storefront's cart and checkout ([ADR 0015](adr/0015-commerce-and-stripe-boundary.md), [packages/commerce/README.md](../packages/commerce/README.md)). All public by design. The package also provides an explicit in-memory demo adapter for development. The shared app shopping cart requires a reachable Medusa host and publishable key.

The shared Bag, checkout and customer-session code reads the public Medusa
URL/key in its web/native adapters. A catalog demo is not proof of a working
cart or live payment credentials. The client Stripe elements read their own
test publishable keys; Medusa's secret stays on its server.
The `*_MEDUSA_REGION_ID` placeholders are not read by the current storefront
adapters: confirm the region returned by Medusa during test checkout.

| Variable | Read by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Web | Medusa's origin (https, or http for a local backend) and the web sales channel's `pk_` key |
| `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | iOS, Android, Quest, PICO | The same, with the app sales channel's key |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Web (Payment Element) | `pk_test_` only. A `pk_live_` key is refused unless the app opts in with `allowLive`. [Stripe API keys](https://docs.stripe.com/keys) |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Native (PaymentSheet) | Same rule |
| `STRIPE_APPLE_MERCHANT_ID` | `apps/mobile/app.config.ts` at prebuild | Apple Pay merchant id registered in your Apple Developer account. Empty adds no Apple Pay entitlement. Never commit a real one. [Apple Pay with Stripe](https://docs.stripe.com/apple-pay?platform=react-native) |

## Subscriptions (`packages/billing`, `packages/entitlements`)

Studio+ through RevenueCat ([ADR 0014](adr/0014-revenuecat-membership.md), [docs/billing/revenuecat.md](billing/revenuecat.md)); Stripe stays for physical goods only, and the two never share a checkout. The public SDK keys ship in the client. With no key, billing is unconfigured and every membership screen says so. Whether a user holds Studio+ is the server's answer (`GET /payload-api/entitlements/me`), from the RevenueCat variables in the Payload table above.

| Variable | Read by | Notes |
| --- | --- | --- |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | iOS and iPadOS | App Store key, starts `appl_` |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | Android phones and tablets | Google Play key, starts `goog_`. Quest and PICO show membership status only and read no key |
| `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` | Web (Web Billing) | Sandbox key `rcb_sb_` only, in every environment; a production `rcb_` key is refused (`packages/billing/src/key-policy.ts`). Test Store keys (`test_`) work in development only. Going live is section 7 of [docs/billing/revenuecat.md](billing/revenuecat.md). [Web SDK](https://www.revenuecat.com/docs/web/web-billing/web-sdk) |

## Medusa (`apps/medusa/.env`)

Medusa keeps its own file and its own database. [`apps/medusa/.env.example`](../apps/medusa/.env.example) lists every variable with its default: `DATABASE_URL` (a database that is never Payload's) and `DATABASE_URL_UNPOOLED` (its direct host), the pool sizes, `JWT_SECRET` and `COOKIE_SECRET` (required in production), the CORS origins, `MEDUSA_WORKER_MODE`, the Better Auth JWKS settings that let Medusa trust a storefront sign-in, Stripe (`STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`; test keys only unless `STRIPE_LIVE_MODE=true`), the Payload sync key, and the transactional notification settings (`BUSINESS_NOTIFICATION_*`, `TWILIO_*`, `RESEND_API_KEY`, `EXPO_ACCESS_TOKEN`; capture and dispatch are off unless switched on, a channel with missing settings fails closed, and `GET /admin/notifications/health` and Payload's Health view report each channel as configured, not configured or misconfigured). Email and push use the same SDKs as Payload's auth mail and Inbox pushes ([Resend Node SDK](https://resend.com/docs/send-with-nodejs), [expo-server-sdk](https://github.com/expo/expo-server-sdk-node)); Twilio is called over its [Messages REST API](https://www.twilio.com/docs/messaging/api/message-resource). [ADR 0012](adr/0012-medusa-backend.md) and [ADR 0013](adr/0013-medusa-on-postgres-only.md) explain each. There is no Redis variable.

For signed Medusa email receipts, set `RESEND_BUSINESS_WEBHOOK_SECRET` on the
Medusa host only and point [Resend’s webhook](https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests)
at `/hooks/notifications/resend` for delivered, bounced, complained and
suppressed events. Existing retries should finish before enabling receipt tags
to avoid changing the payload of a send Resend already idempotently accepted.
The endpoint records only message/delivery IDs and outcomes, never addresses
or email content. Bounce, complaint and suppression outcomes cannot be
retried from the same failed delivery; resolve the recipient problem first.

Delivery fulfillment (`src/fulfillment-providers.ts`): manual fulfillment (parcel, white-glove) is always on. `DELIVERY_OWN_DRIVER_ENABLED=true` adds local delivery by the store's own drivers, offered where a white-glove delivery zone covers the address. `GET /admin/delivery-providers` reports which providers are on and which variable names are missing, never their values. No courier service (Uber Direct, DoorDash Drive, Roadie, Shippo, ShipStation) is wired yet.

## Planned for later waves

No code reads these yet. They are in the templates so each environment can be provisioned ahead of time.

| Group | Variables | Differs per environment | Where to get it |
| --- | --- | --- | --- |
| Video calls (Fishjam) | `FISHJAM_ID`, `FISHJAM_MANAGEMENT_TOKEN` | Yes | [Fishjam docs](https://fishjam.swmansion.com/docs) |
| Push (Expo) | `EXPO_ACCESS_TOKEN`, only if push security is on in your Expo account | No | [Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/) |

### Per platform, in short

| Platform | Reads |
| --- | --- |
| Web (`apps/web`) | `NEXT_PUBLIC_*` (site URL, RevenueCat Web, PostHog, Sentry; Medusa and Stripe storefront settings), `ATELIER_LABS`, the Sentry upload variables at build time, and every Payload and Better Auth variable, because it serves `/payload-api` |
| iOS and Android apps (`apps/mobile`) | `EXPO_PUBLIC_*` (app URL, Google and passkey sign-in, RevenueCat, PostHog, Sentry, ReactVision; Medusa and Stripe storefront settings), plus `STRIPE_APPLE_MERCHANT_ID` and the Sentry upload variables at build time. iOS uses the RevenueCat `appl_` key, Android the `goog_` key |
| Quest and PICO | The Android set, plus `EXPO_PUBLIC_META_QUEST_APP_ID` or `PICO_APP_ID` |
| Admin (`apps/admin-vite`) | Every Payload and Better Auth variable, plus `ADMIN_URL` |
| Medusa (`apps/medusa`) | Its own `apps/medusa/.env` |

Per-environment values for each provider, and the provider steps of a release, are in the [deploy checklist](release/DEPLOY-CHECKLIST.md#2-environment-variables).

### Business profile

`BUSINESS_SLUG`, `BUSINESS_INDUSTRY`, `BUSINESS_ENABLE` and `BUSINESS_DISABLE` choose the business a deployment serves and its optional modules. Unset, the deployment is the ATELIER furniture demo. Set the same values for the web app (which serves Payload) and in the EAS profile of that business's mobile builds. Each business needs its own Payload and Medusa databases: Payload refuses to start against a database another business owns. Values, modules, provisioning and recovery are in [Business profiles](BUSINESS-PROFILES.md).

[Back to the docs index](README.md)

## ATELIER catalog publication environment

The [seed/catalog guide](SEED-CATALOG.md#8-media-and-publication-requirements) lists every media importer variable, its owner and target. Configure server-side secrets only in the protected environment. `BUSINESS_SLUG=atelier` is mandatory for the ATELIER-only importers even when the storefront's default business is ATELIER. Do not use public publishable keys for admin media upload or reuse one business's credentials for another.

### Atelier showroom demo

The Atelier Vercel project sets `ATELIER_DEMO_STORE=true`. Next exposes the public mode flag at build time. The Atelier native build profiles use `EXPO_PUBLIC_ATELIER_DEMO=true` and must point `EXPO_PUBLIC_APP_URL` at the same demo API. Apply `packages/payload/src/demo/schema.sql` to the demo database before deploying.

Demo furniture checkout uses the catalogue price, a sample address and a choice of approved or declined test cards. A receipt shows the simulated processing, transit and delivery stages at zero, five and ten minutes. The annual Studio+ demo uses the same card choices. It records an expiring sandbox entitlement for the signed-in account. Neither flow needs payment credentials.

For real transactional texts on simulated orders, the web server uses the existing Atelier Twilio account settings `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and either `TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_FROM_NUMBER`. Share only the Atelier sender with this deployment. With those settings available, the shopper can opt in and verify a US mobile number before placing the order. The server sends the processing text after checkout and a five-minute scheduled job dispatches the remaining events. Configure `CRON_SECRET` on the production project. The shopper can track an order on its receipt with SMS off. Accepted provider message IDs are recorded for reconciliation. An ambiguous send is held for review to avoid duplicate messages.
