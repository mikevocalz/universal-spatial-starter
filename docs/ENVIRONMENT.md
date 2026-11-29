# Environments and variables

**Nothing is required to run the starter.** The web app, the native app and Storybook all boot with an empty environment. This page covers the three environments, where values live in each, and every variable the stack reads today or will read once the backend lands.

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
| `NEXT_PUBLIC_SITE_URL` | Not read yet | The storefront's public URL, for canonical links and auth callbacks once W4 lands |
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

The owner chose [PostHog](https://posthog.com/) for product analytics and [Sentry](https://sentry.io/) for error monitoring (2026-11-29). Neither SDK is wired into the apps yet, so these variables do nothing today; with no key set, both stay off. Use `APP_ENV` as the PostHog property and the Sentry `environment`, rather than a separate variable.

| Variable | Read by | Secret | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | Web | No | Project API key (starts `phc_`). Host `https://us.i.posthog.com` or `https://eu.i.posthog.com`. [Next.js guide](https://posthog.com/docs/libraries/next-js) |
| `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` | iOS, Android, Quest, PICO | No | Same project key. [React Native guide](https://posthog.com/docs/libraries/react-native) |
| `NEXT_PUBLIC_SENTRY_DSN` | Web | No | DSN of the web Sentry project. [Next.js guide](https://docs.sentry.io/platforms/javascript/guides/nextjs/) |
| `EXPO_PUBLIC_SENTRY_DSN` | Native apps | No | DSN of the mobile Sentry project. [Expo guide](https://docs.sentry.io/platforms/react-native/manual-setup/expo/) |
| `SENTRY_DSN` | Payload host (W4) | No | DSN of the server project |
| `SENTRY_ORG`, `SENTRY_PROJECT` | Builds (source-map upload) | No | On each host, set `SENTRY_PROJECT` to that app's project |
| `SENTRY_AUTH_TOKEN` | Builds (source-map upload) | **Yes** | Set it in Vercel and as an EAS secret only. [Auth tokens](https://docs.sentry.io/account/auth-tokens/) |

Use a separate PostHog project and separate Sentry projects for production, so staging traffic never mixes with customer data.

## Variables for the backend (W4 and later)

No code reads these yet. They are in the templates so each environment can be provisioned ahead of time. The names follow [ADR 0005](adr/0005-admin-topology.md), [ADR 0010](adr/0010-payload-and-auth-versions.md), the owner decisions in [DECISIONS.md](evidence/PR0/DECISIONS.md) and the Payload ecommerce template; W4 confirms each one against the code it adds. Everything without a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` prefix is server-only and goes to `apps/admin-vite`, the Payload host.

| Group | Variables | Differs per environment | Where to get it |
| --- | --- | --- | --- |
| Database (Neon Postgres) | `DATABASE_URL` (pooled, host has `-pooler`), `DATABASE_URL_UNPOOLED` (direct, for migrations) | Yes: one [Neon branch](https://neon.com/docs/introduction/branching) per environment | [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) |
| Payload | `PAYLOAD_SECRET`, `PAYLOAD_SERVER_URL`, `PAYLOAD_PUSH` (`true` in development only), `PREVIEW_SECRET` | Yes: a new secret each, `openssl rand -base64 32` | [Payload environment variables](https://payloadcms.com/docs/configuration/environment-vars), [Postgres adapter](https://payloadcms.com/docs/database/postgres) |
| API location for the apps | `NEXT_PUBLIC_API_URL`, `EXPO_PUBLIC_API_URL` | Yes | The `admin-vite` origin |
| Better Auth | `BETTER_AUTH_SECRET` (32+ characters), `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, `AUTH_REQUIRE_EMAIL_VERIFICATION`, `AUTH_STAFF_REQUIRE_TWO_FACTOR` | Yes | [Better Auth installation](https://www.better-auth.com/docs/installation) |
| Email (Resend) | `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | Key per environment | [Resend API keys](https://resend.com/docs/dashboard/api-keys/introduction) |
| Social sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER` | Redirect URLs differ | [Google credentials](https://console.cloud.google.com/apis/credentials), [Apple service ids](https://developer.apple.com/account/resources/identifiers/list/serviceId) |
| Media (Bunny) | `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL` | Use a zone per environment | [Bunny Storage API](https://docs.bunny.net/reference/storage-api) |
| Payments for goods (Stripe) | `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOKS_SIGNING_SECRET` | Test keys in development and staging, live keys in production | [Stripe API keys](https://docs.stripe.com/keys) |
| Subscriptions (RevenueCat) | `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` (starts `appl_`), `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` (starts `goog_`), `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` (Web Billing: sandbox key `rcb_sb_` outside production), `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_HEADER` | Web key and webhook | [RevenueCat API keys](https://www.revenuecat.com/docs/projects/authentication), [Web SDK](https://www.revenuecat.com/docs/web/web-billing/web-sdk), [webhooks](https://www.revenuecat.com/docs/integrations/webhooks) |
| Video calls (Fishjam) | `FISHJAM_ID`, `FISHJAM_MANAGEMENT_TOKEN` | Yes | [Fishjam docs](https://fishjam.swmansion.com/docs) |
| Push (Expo) | `EXPO_ACCESS_TOKEN`, only if push security is on in your Expo account | No | [Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/) |

RevenueCat sells the Studio+ subscription (DECISIONS.md #8) and Stripe sells the furniture; the two never share a checkout. The RevenueCat public keys are meant to ship in the client. Whether RevenueCat purchases work on the Quest and PICO builds, which have no Google Play billing, is not verified.

### Per platform, in short

| Platform | Reads |
| --- | --- |
| Web storefront (`apps/web`) | `NEXT_PUBLIC_*` (site and API URLs, Stripe, RevenueCat Web, PostHog, Sentry), `ATELIER_LABS`, and `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN` at build time |
| iOS and Android apps (`apps/mobile`) | `EXPO_PUBLIC_*` (API URL, RevenueCat, PostHog, Sentry, ReactVision), plus the Sentry upload variables at build time. iOS uses the RevenueCat `appl_` key, Android the `goog_` key |
| Quest and PICO | The Android set, plus `EXPO_PUBLIC_META_QUEST_APP_ID` or `PICO_APP_ID` |
| Payload host (`apps/admin-vite`, W4) | Every server-only variable above |

[Back to the docs index](README.md)
