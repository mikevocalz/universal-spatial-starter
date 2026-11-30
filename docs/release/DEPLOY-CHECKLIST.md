# Deploy checklist

[Release index](README.md) · [Testing strategy](TESTING-STRATEGY.md) · [Test mode](TEST-MODE.md) · [Rebranding](REBRANDING.md)

This checklist covers the four provider integrations (Sentry, PostHog, RevenueCat, and Stripe through Medusa and Better Auth) and the parts of Payload and Medusa they depend on. It names what a person sets and in what order. Nothing in this repo creates a provider account, project, product, key or webhook.

Rows tagged **#63** or **#64** describe code on `feat/commerce-stripe` ([#63](https://github.com/mikevocalz/universal-spatial-starter/pull/63)) or `feat/entitlements-sync` ([#64](https://github.com/mikevocalz/universal-spatial-starter/pull/64)). Their file links resolve once those PRs merge.

The starter runs every provider in **test or sandbox mode**. Going live is a separate, owner-only step ([section 7](#7-test-to-live-owner-only)).

## Hosts and environments

| Host | What runs there | Environment names |
| --- | --- | --- |
| Vercel, `apps/web` | Next.js storefront, and Payload with Better Auth at `/payload-api` ([route](../../apps/web/app/payload-api/[...slug]/route.ts)) | Development (local), Preview = staging, Production |
| `apps/admin-vite` | The Payload admin, and the same `/payload-api` for the admin's own calls ([.env.example](../../.env.example), `ADMIN_URL`) | as above |
| EAS, `apps/mobile` | iOS, Android, Quest and PICO builds ([eas.json](../../apps/mobile/eas.json) profiles `development`, `preview`, `production`) | `development`, `preview` = staging, `production` |
| Medusa, `apps/medusa` | Catalog, carts, orders, Stripe PaymentIntents. Production runs a `server` and a `worker` (`MEDUSA_WORKER_MODE`) | local, staging, production |
| Your shell | One-off scripts: PostHog dashboard provisioning, seeds, reconcile | n/a |

`APP_ENV` is `development`, `staging` or `production` everywhere ([app-env.ts](../../packages/observability/src/app-env.ts)). On mobile an explicit `APP_ENV` wins, otherwise the EAS profile decides: `production` gives production, `preview` gives staging, anything else development ([app.config.ts](../../apps/mobile/app.config.ts)). On the web `next.config.ts` sets `NEXT_PUBLIC_APP_ENV` from `APP_ENV`, else from `VERCEL_ENV` (`production`, `preview` gives staging) ([next.config.ts](../../apps/web/next.config.ts)).

`next build` and `next start` run with `NODE_ENV=production`, so a Vercel Preview (staging) gets every production rule in Payload: `DATABASE_URL`, `PAYLOAD_SECRET`, Bunny and an https `BETTER_AUTH_URL` are required ([env.ts](../../packages/payload/src/env.ts), [auth/env.ts](../../packages/payload/src/auth/env.ts)), and RevenueCat sandbox events are ignored unless `REVENUECAT_ALLOW_SANDBOX=true` (#64).

## 1. Pre-deploy

- [ ] CI is green on the release commit. Jobs in [ci.yml](../../.github/workflows/ci.yml): `ci`, `medusa`, `swift-native-navigation`, `bundle-size-native` (ios, android), `bundle-size`.
- [ ] The provider package tests pass locally. The `ci` job's test step does not run them ([TESTING-STRATEGY.md](TESTING-STRATEGY.md#gaps)):
      `pnpm --filter @acme/observability --filter @acme/analytics --filter @acme/experimentation --filter @acme/billing --filter @acme/entitlements --filter @acme/commerce test`
- [ ] Bundle budgets: the `bundle-size` job compares against [budgets.json](../perf/budgets.json). ADR 0017 and ADR 0013 record that the native Hermes budgets need an owner decision after Sentry and PostHog; confirm the decision is recorded before release.
- [ ] No `.env` file is committed (the `ci` job fails on one) and no secret is under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name. Payload refuses to start if one is (`publicLeaks` in [env.ts](../../packages/payload/src/env.ts)).
- [ ] Every Stripe key in every environment is a test key (`sk_test_...`, `rk_test_...`, `pk_test_...`) and the RevenueCat web key is a sandbox key (`rcb_sb_...`). The code refuses the others; check anyway.
- [ ] Rollback triggers in [section 8](#8-rollback-triggers) are agreed with the on-call person.

## 2. Environment variables

Names come from the code. "Unset" means the provider is off and the app says so; it is never an error. Values below are shapes, not real values.

### 2.1 Payload, Better Auth and Medusa (needed by the webhooks)

Only the variables the provider work depends on. The full list is in [.env.example](../../.env.example) and [apps/medusa/.env.example](../../apps/medusa/.env.example).

| Variable | Host | Dev | Staging | Production | Read in |
| --- | --- | --- | --- | --- | --- |
| `DATABASE_URL` | web, admin | local Postgres | Neon pooled URL | Neon pooled URL (required) | [env.ts](../../packages/payload/src/env.ts) |
| `PAYLOAD_SECRET` | web, admin | optional | required | required | [env.ts](../../packages/payload/src/env.ts) |
| `BETTER_AUTH_SECRET` | web, admin | optional | required | required | [auth/env.ts](../../packages/payload/src/auth/env.ts) |
| `BETTER_AUTH_URL` | web, admin | `http://localhost:3000` (default) | https origin | https origin (required) | [auth/env.ts](../../packages/payload/src/auth/env.ts) |
| `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_CDN_URL` | web, admin | optional | required | required | [env.ts](../../packages/payload/src/env.ts) |
| `DATABASE_URL` | medusa | local Postgres | Neon, separate database | Neon, separate database (required) | [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |
| `REDIS_URL` | medusa | unset | recommended | required | [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |
| `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | medusa | defaults | required (remote database) | required | [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |
| `BETTER_AUTH_JWKS_URL`, `BETTER_AUTH_ISSUER` | medusa | localhost defaults | required | required | [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |
| `MEDUSA_BACKEND_URL` | medusa, web | `http://localhost:9000` | https | https | [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |
| `PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY` | medusa | both or neither | both | both, https | `payloadSyncOptions` in [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts) |

Medusa treats any process against a non-local database as strict, with the same secret and CORS rules as production (`isLocalDatabase` in [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts)).

### 2.2 Sentry (`@acme/observability`, #68)

| Variable | Host | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | EAS | unset, or a dev project DSN | `atelier-mobile` DSN | `atelier-mobile` DSN | Inlined at build. Public by design. |
| `NEXT_PUBLIC_SENTRY_DSN` | Vercel | unset, or a dev DSN | `atelier-web` DSN | `atelier-web` DSN | Browser; server falls back to it. With neither DSN set, `withSentryConfig` is not applied ([next.config.ts](../../apps/web/next.config.ts)). |
| `SENTRY_DSN` | Vercel | unset | optional | optional | Server and edge only. |
| `SENTRY_ORG`, `SENTRY_PROJECT` | EAS, Vercel | unset | org slug, project | org slug, project | Upload target. Payload's Health view also uses them for its dashboard link (#63). |
| `SENTRY_AUTH_TOKEN` | EAS secret, Vercel Sensitive | unset | set | set | Build machines only. Never public, never passed to the Expo plugin. Without it, uploads are skipped and builds still pass. |
| `APP_ENV` | all | `development` | `staging` (or derived) | `production` (or derived) | Sentry `environment` and the sampling row. |
| `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE` | EAS | optional | optional | optional | Defaults: 1.0 / 0.5 / 0.1 ([sampling.ts](../../packages/observability/src/sampling.ts)). |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACES_SAMPLE_RATE` | Vercel | optional | optional | optional | Browser and server overrides. |

Source: [packages/observability/README.md](../../packages/observability/README.md), [docs/observability/sentry.md](../observability/sentry.md).

### 2.3 PostHog (`@acme/analytics`, `@acme/experimentation`, #69)

| Variable | Host | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | Vercel | unset, or dev project `phc_...` | staging project key | production project key | Unset: analytics off. A `phx_` key is refused. |
| `NEXT_PUBLIC_POSTHOG_HOST` | Vercel | default US | region host | region host | Default `https://us.i.posthog.com`. |
| `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` | EAS | as above | as above | as above | Apps. |
| `NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED`, `EXPO_PUBLIC_ANALYTICS_CONSENT_REQUIRED` | Vercel, EAS | default `true` | `true` | `true` unless a market allows opt-out | `false` treats unset consent as granted. |
| `POSTHOG_SERVER_KEY`, `POSTHOG_SERVER_HOST` | web server | unset | separate server-only project | separate server-only project | Unset falls back to the public key, and revenue tiles can then be forged ([server.ts](../../packages/analytics/src/server/server.ts)). |
| `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`, `POSTHOG_API_HOST` | your shell | n/a | n/a | n/a | Only for `pnpm --filter @acme/analytics dashboards:provision --apply`. Never in an app env. |
| `POSTHOG_PROJECT_ID`, `POSTHOG_REGION` | web server | optional | optional | optional | Health view dashboard link only (#63). |

Source: [packages/analytics/README.md](../../packages/analytics/README.md), [docs/analytics/posthog.md](../analytics/posthog.md).

### 2.4 RevenueCat and Studio+ (`@acme/billing`, `@acme/entitlements`, #70 and #64)

| Variable | Host | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | EAS | `appl_...`, or `test_...` (Test Store, development only) | `appl_...` | `appl_...` | The store decides sandbox on native ([key-policy.ts](../../packages/billing/src/key-policy.ts)). |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | EAS | `goog_...` or `test_...` | `goog_...` | `goog_...` | As above. |
| `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` | Vercel | `rcb_sb_...` | `rcb_sb_...` | `rcb_sb_...` | A live `rcb_` key is refused by code. |
| `REVENUECAT_WEBHOOK_AUTH_HEADER` | web server | unset, or 32+ random characters | 32+ random characters | 32+ random characters | Exact `Authorization` value set on the RevenueCat webhook (#64, [revenuecat/env.ts](../../packages/payload/src/revenuecat/env.ts)). |
| `REVENUECAT_SECRET_API_KEY` | web server | unset, or v1 `sk_...` | v1 `sk_...` | v1 `sk_...` | Reads subscribers back. Set both or neither. |
| `REVENUECAT_ALLOW_SANDBOX` | web server | unset (allowed) | `true` | unset or `false` | Unset means allowed except under `NODE_ENV=production`, which includes Vercel Preview. |
| `REVENUECAT_PROJECT_ID` | web server | optional | optional | optional | Health view dashboard link only (#63). |

Source: [packages/billing/README.md](../../packages/billing/README.md), [docs/billing/revenuecat.md](../billing/revenuecat.md), [docs/billing/webhooks.md](../billing/webhooks.md) (#64).

### 2.5 Stripe through Medusa (payments, #63)

| Variable | Host | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| `STRIPE_API_KEY` | medusa | unset (system provider only), or `sk_test_...` / `rk_test_...` | test key | test key until go-live | Registers `pp_stripe_stripe`. A live key throws unless `STRIPE_LIVE_MODE=true` (`stripeOptions` in [apps/medusa/src/env.ts](../../apps/medusa/src/env.ts)). |
| `STRIPE_WEBHOOK_SECRET` | medusa | `whsec_...` from `stripe listen` | endpoint secret | endpoint secret (required under `NODE_ENV=production`) | Medusa's endpoint only. |
| `STRIPE_LIVE_MODE` | medusa | unset | unset | unset until go-live | Owner-only. |

Outside local development the region must offer Stripe: with no `STRIPE_API_KEY`, `regionPaymentProviders` throws ([payment-providers.ts](../../apps/medusa/src/payment-providers.ts)).

### 2.6 Stripe through Payload and Better Auth (customers, #63)

| Variable | Host | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| `STRIPE_SECRET_KEY` | web server | unset, or `sk_test_...` / `rk_test_...` | test key | test key until go-live | Same Stripe account and mode as Medusa's key ([stripe/env.ts](../../packages/payload/src/stripe/env.ts)). |
| `STRIPE_WEBHOOKS_SIGNING_SECRET` | web server | `whsec_...` from `stripe listen` | endpoint secret | endpoint secret | Set both or neither; half-set is `invalid` and Stripe stays off. |
| `STRIPE_ALLOW_LIVE_MODE` | web server | unset | unset | unset until go-live | Owner-only. |
| `STRIPE_CREATE_CUSTOMER_ON_SIGN_UP` | web server | optional | optional | optional | `true` creates the Stripe customer at sign-up. Otherwise (the default) the storefront calls `POST /payload-api/stripe/customer` once before checkout ([customer.ts](../../packages/payload/src/stripe/customer.ts)). |

### 2.7 Storefront commerce clients (`@acme/commerce`, #63)

| Variable | Host | Notes |
| --- | --- | --- |
| `MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`, `MEDUSA_REGION_ID` | web server | Both of the first two, or neither (in-memory demo store). Key must start `pk_` ([commerce/src/env.ts](../../packages/commerce/src/env.ts)). |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MEDUSA_REGION_ID` | Vercel | "ATELIER Web storefront" key from the Medusa seed. |
| `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `EXPO_PUBLIC_MEDUSA_REGION_ID` | EAS | "ATELIER App" key from the Medusa seed. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Vercel, EAS | `pk_test_...`. A `pk_live_` key is refused unless the calling code passes `allowLive: true` ([stripe-key.ts](../../packages/commerce/src/stripe-key.ts)). |
| `STRIPE_APPLE_MERCHANT_ID` | EAS | Apple Pay merchant id for the config plugin. Empty turns Apple Pay off ([app.config.ts](../../apps/mobile/app.config.ts), #63). |

The public `NEXT_PUBLIC_MEDUSA_*`, `EXPO_PUBLIC_MEDUSA_*` and `*_STRIPE_PUBLISHABLE_KEY` names are documented in [packages/commerce/README.md](../../packages/commerce/README.md), but no app reads them yet: `@acme/commerce` takes them as arguments and the storefront is not wired to it on #63. Set them when that wiring lands.

## 3. Migrations, in order

Run Payload migrations over Neon's **direct** host (not `-pooler`), as [.env.example](../../.env.example) says. Payload's guidance is to migrate before building for production ([Payload migrations](https://payloadcms.com/docs/database/migrations)). Production refuses `PAYLOAD_PUSH=true`.

| # | Migration ([index.ts](../../packages/payload/src/migrations/index.ts)) | From |
| --- | --- | --- |
| 1 | `20261129_154419_initial` | main |
| 2 | `20261129_175334_two_factor` | main |
| 3 | `20261129_191019_storefront_content` | main |
| 4 | `20261129_210657_service_accounts_and_product_sync` | main |
| 5 | `20261129_221608_medusa_customer_link` | #67 |
| 6 | `20261129_230636_commerce_stripe` | #63: `users.stripeCustomerId`, `webhook-events`, `audit-logs` |
| 7 | `20261129_231639_entitlements_sync` | #64: billing collections, `room-projects`, `analytics-consent`; seeds `membership-plans` with Studio+ |

Order of the whole rollout:

1. [ ] `pnpm --filter @acme/payload migrate:status`, then `pnpm --filter @acme/payload migrate` with `DATABASE_URL` on the direct host.
2. [ ] Deploy `apps/web` and `apps/admin-vite`. Check `GET {BETTER_AUTH_URL}/payload-api/auth/ok` answers `{ "ok": true }`.
3. [ ] First admin, once: `ADMIN_SEED_PASSWORD=... pnpm --filter @acme/payload seed:admin --email <address>`, then unset the variable.
4. [ ] In the Payload admin, Settings, Service accounts: enable an API key for Medusa's sync. Put it in `PAYLOAD_API_KEY` on Medusa.
5. [ ] `pnpm --filter medusa db:migrate` against Medusa's own database ([Medusa db commands](https://docs.medusajs.com/resources/medusa-cli/commands/db)). This repo has no custom Medusa migration files; the command runs Medusa's module and link migrations.
6. [ ] `pnpm --filter medusa seed`. It is idempotent and prints the two publishable keys. Outside local development it needs `STRIPE_API_KEY`.
7. [ ] `pnpm --filter medusa seed:catalog`, then `pnpm --filter @acme/payload seed:content`.
8. [ ] Deploy Medusa (server and worker). Check `GET {MEDUSA_BACKEND_URL}/health`.

## 4. Webhook endpoints to register

Exactly three. Each has its own secret. No other webhook is served for these providers.

| Provider | URL | Events | Variables | Code |
| --- | --- | --- | --- | --- |
| Stripe → Medusa | `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe` | `payment_intent.*` (see below) | `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_LIVE_MODE` | [medusa-config.ts](../../apps/medusa/medusa-config.ts), [ADR 0015](../adr/0015-commerce-and-stripe-boundary.md) (#63) |
| Stripe → Payload / Better Auth | `{BETTER_AUTH_URL}/payload-api/auth/stripe/webhook` | `customer.created`, `customer.updated`, `customer.deleted` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOKS_SIGNING_SECRET`, `STRIPE_ALLOW_LIVE_MODE` | [stripe/plugin.ts](../../packages/payload/src/stripe/plugin.ts) (#63) |
| RevenueCat → Payload | `{BETTER_AUTH_URL}/payload-api/webhooks/revenuecat` | all (the body only names users; the server reads each back) | `REVENUECAT_WEBHOOK_AUTH_HEADER`, `REVENUECAT_SECRET_API_KEY` | [revenuecat/webhook.ts](../../packages/payload/src/revenuecat/webhook.ts) (#64) |

`{BETTER_AUTH_URL}` is the public origin that serves `/payload-api`.

- [ ] **Medusa's Stripe endpoint.** Stripe's dashboard takes event names, not `payment_intent.*`. Medusa's docs list `payment_intent.amount_capturable_updated`, `payment_intent.succeeded`, `payment_intent.payment_failed` and `payment_intent.partially_funded` ([Medusa Stripe provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe)). The installed handler (`@medusajs/payment-stripe` 2.23.1, `dist/core/stripe-base.js`, `getWebhookActionAndData`) also acts on `payment_intent.created`, `payment_intent.processing`, `payment_intent.canceled` and `payment_intent.requires_action`. Subscribe to all eight. Checkout authorises only (`capture: false`), so `amount_capturable_updated` is the event that marks a payment authorised.
- [ ] **Payload's Stripe endpoint.** Only the three `customer.*` events. Never `payment_intent.*`, `charge.*`, `refund.*` or `checkout.session.*`: those are Medusa's, and one that arrives here is recorded as skipped and counted as misrouted ([docs/billing/webhooks.md](../billing/webhooks.md), #64).
- [ ] **RevenueCat.** Integrations, Webhooks: the URL above, with the Authorization header set to the same random value as `REVENUECAT_WEBHOOK_AUTH_HEADER` (at least 32 characters; `openssl rand -hex 32`). Create a v1 secret API key for `REVENUECAT_SECRET_API_KEY`. Send RevenueCat's test event: it is recorded as `skipped` ([RevenueCat webhooks](https://www.revenuecat.com/docs/integrations/webhooks)).
- [ ] Both Stripe keys belong to the same Stripe account and the same mode ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md), "Two Stripe keys and two webhooks").
- [ ] Schedule `pnpm --filter @acme/payload reconcile:entitlements` (for example every 15 minutes). Nothing in the repo schedules it.

Stripe webhook setup: [Stripe webhooks](https://docs.stripe.com/webhooks).

### Webhook failures in Sentry

A webhook that fails is rolled back, recorded as `failed` and answered with a 5xx, and both endpoints also report it to Sentry under the `webhooks` domain, with the provider, event type and event id as context and a scrubbed message (`sentryOnError` in [hooks.ts](../../packages/payload/src/hooks.ts)). It goes through `@acme/observability`'s hub, so it sends only where the web server started Sentry with a DSN; the admin and `reconcile:entitlements` do not start Sentry, so their failures are only in `webhook-events` and the script's output.

- [ ] The money-path alert in [alerts.md](../observability/alerts.md) includes the `webhooks` domain.

### Server events to PostHog (owner decision)

The RevenueCat webhook builds a server event after each committed sync (`subscription_activated`, `subscription_renewed`, `subscription_cancelled`, `subscription_expired`, `subscription_restored`, already in the registry's shape) and hands it to `onServerEvent` in [hooks.ts](../../packages/payload/src/hooks.ts). Nothing wires that hook, so no billing event reaches PostHog, and dashboard 06's tiles built on `subscription_activated` stay empty ([dashboards.md](../analytics/dashboards.md)). This is left to the owner because it needs a consent decision:

- PostHog may only receive an event for a person who consented (`mayTrack` in [consent.ts](../../packages/analytics/src/core/consent.ts)). The apps keep consent on the device today; nothing writes the `analytics-consent` collection on the server, so a server-side capture has no consent to read and would have to send nothing, or the apps would first have to sync the choice to the server.
- The wiring, once consent is stored on the server: at server start, call `configureServerHooks({ ...DEFAULT_SERVER_HOOKS, onServerEvent })`, where `onServerEvent` reads the user's `analytics-consent` row and calls `createServerAnalytics().forUser(event.distinctId, { consent }).capture(event.name, event.properties, { eventId: event.eventId, timestamp: event.timestamp })` from `@acme/analytics/server` ([server.ts](../../packages/analytics/src/server/server.ts)). Keep `DEFAULT_SERVER_HOOKS` in the call, or Sentry reporting is replaced too.
- [ ] Set `POSTHOG_SERVER_KEY` to a separate server-only project before wiring it; with the public key anyone could send look-alike revenue events.
- [ ] Decide, record, then wire. Until then, subscription numbers come from RevenueCat's own charts ([RevenueCat charts](https://www.revenuecat.com/docs/dashboard-and-metrics/charts)).

## 5. Sentry source maps and native symbols

Details are in [docs/observability/sentry.md](../observability/sentry.md), sections 1, 2 and 4.

- [ ] Projects `atelier-mobile` (React Native) and `atelier-web` (Next.js) exist. An org auth token with `project:releases` and `org:read` is stored as an EAS secret and a Vercel Sensitive variable.
- [ ] **EAS builds.** With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` set for the profile, the `@sentry/react-native/expo` plugin's Xcode and Gradle steps create the release and upload the JS source map, iOS dSYMs, and Android mapping and native symbols ([Sentry Expo source maps](https://docs.sentry.io/platforms/react-native/guides/expo/sourcemaps/uploading/expo/), [Sentry Expo debug symbols](https://docs.sentry.io/platforms/react-native/guides/expo/upload-debug/)). Without the token the plugin skips upload (`disableAutoUpload` in [app.config.ts](../../apps/mobile/app.config.ts)).
- [ ] Release name native: `<bundle id>@<version>+<build>`, `dist` = build number ([runtime.native.ts](../../packages/observability/src/runtime.native.ts)). EAS builds for Quest and PICO upload the same way.
- [ ] **Vercel builds.** With a DSN and the token, `withSentryConfig` uploads client and server source maps, deletes them from the output and finalizes `atelier-web@<version>+<sha12>` ([next.config.ts](../../apps/web/next.config.ts), [Sentry Next.js source maps](https://docs.sentry.io/platforms/javascript/guides/nextjs/sourcemaps/)).
- [ ] After a native rollout, finalize the release: `npx sentry-cli releases finalize "<release>"`. For native and web, record the deploy: `npx sentry-cli deploys new --release "<release>" -e production` (`-e staging` for Preview and the `preview` profile).
- [ ] EAS Update is not installed, so there are no OTA source maps to upload yet.
- [ ] Server-side Advanced Data Scrubbing rules are applied in both projects ([sentry.md](../observability/sentry.md), section 7). Alerts and monitors exist per environment ([alerts.md](../observability/alerts.md)).

## 6. Store products and the RevenueCat offering

Identifiers from the owner's spec. They must match [plans.ts](../../packages/billing/src/plans.ts) and, on the server, [entitlements/plans.ts](../../packages/payload/src/entitlements/plans.ts) (#64).

| Thing | Identifier |
| --- | --- |
| Entitlement | `studio_plus` |
| Offering (set as current) | `studio_plus_default` |
| Package | `$rc_annual` |
| App Store product | `atelier_studio_plus_annual`, auto-renewable, 1 year |
| Google Play subscription | `atelier_studio_plus`, base plan `annual`, auto-renewing |
| Web Billing product | `atelier_studio_plus_annual`, 1 year |

- [ ] Price $79.99 a year, set in each store. No price is in the repo; the paywall shows the offering's price.
- [ ] App Store Connect: Paid Apps agreement active, subscription group, product, grace period on, In-App Purchase key and Server Notifications V2 to RevenueCat ([offer auto-renewable subscriptions](https://developer.apple.com/help/app-store-connect/manage-subscriptions/offer-auto-renewable-subscriptions)).
- [ ] Play Console: a signed build on a testing track first, then the subscription and base plan, grace period and account hold, service account and real-time notifications to RevenueCat.
- [ ] RevenueCat: one project with App Store, Play Store and Web Billing apps; the entitlement attached to all three products; the offering marked current; restore behaviour **Transfer if there are no active subscriptions** ([connect a store](https://www.revenuecat.com/docs/projects/connect-a-store), [product configuration](https://www.revenuecat.com/docs/offerings/products-overview)).
- [ ] Full steps: [docs/billing/revenuecat.md](../billing/revenuecat.md).

## 7. Test to live (owner only)

The starter never takes real money. Each switch below is a deliberate act by the owner, done once, in a reviewed change or in a provider dashboard. Nobody else flips them, and no agent does.

| Provider | What changes | Where |
| --- | --- | --- |
| Stripe, Medusa | Live `STRIPE_API_KEY`, `STRIPE_LIVE_MODE=true`, a live-mode webhook endpoint and its `STRIPE_WEBHOOK_SECRET` | Medusa host env, Stripe dashboard in live mode |
| Stripe, Payload | Live `STRIPE_SECRET_KEY`, `STRIPE_ALLOW_LIVE_MODE=true`, a live `customer.*` endpoint and its `STRIPE_WEBHOOKS_SIGNING_SECRET` | web server env, Stripe dashboard |
| Stripe, clients | `pk_live_...` keys, and a code change that passes `allowLive: true` to `readStripePublishableKey` | [stripe-key.ts](../../packages/commerce/src/stripe-key.ts) callers (#63) |
| RevenueCat web | Live `rcb_...` key, and lifting the sandbox guard in [key-policy.ts](../../packages/billing/src/key-policy.ts) and [revenuecat-web.ts](../../packages/billing/src/revenuecat-web.ts) in the same change; Stripe in live mode in RevenueCat Web Billing | [revenuecat.md](../billing/revenuecat.md), section 7 |
| RevenueCat server | `REVENUECAT_ALLOW_SANDBOX` unset or `false` in production, so sandbox purchases never grant production access | web server env |
| App Store, Play | Products approved; the same `appl_` and `goog_` keys serve both sandbox and production | store consoles |
| Membership legal | Real terms and privacy links in `MEMBERSHIP_LEGAL` | [membership/parts.tsx](../../packages/app/screens/membership/parts.tsx) |

Before the switch: the webhooks in section 4 are deployed and answering, the Health view (#63) shows every provider "Configured", and `reconcile:entitlements` is scheduled. Stripe's key rules: [Stripe API keys](https://docs.stripe.com/keys).

## 8. Rollback triggers

Decide these before the deploy. Thresholds for Sentry come from [alerts.md](../observability/alerts.md).

| Trigger | Where you see it | Action |
| --- | --- | --- |
| Crash-free session rate below 99% for a production release (1 hour window) | Sentry, `atelier-mobile` | Halt the store rollout; ship the previous build |
| More than 5 events in 10 minutes tagged `domain` `checkout.stripe`, `purchase.revenuecat`, `entitlements.sync` or `webhooks` | Sentry money-path alert | Roll back web or Medusa; check webhook rows |
| `webhook-events` rows stuck in `failed` or `received` after a reconcile run | Payload admin Overview (#63) | Stop; fix the handler before more events arrive |
| The Health view shows a provider "Misconfigured" | Payload admin Health (#63) | Fix the env or roll back the deploy that changed it |
| Web uptime check fails 3 times in a row | Sentry uptime monitor | Roll back the Vercel deployment |
| `GET {MEDUSA_BACKEND_URL}/health` fails or orders stop reaching a settled state | Medusa | Roll back Medusa |
| Any live-mode charge or `PRODUCTION` RevenueCat event while the starter is meant to be in test mode | Stripe dashboard, RevenueCat | Remove the live key at once; tell the owner |

Rolling back:

- Web and admin: redeploy the previous Vercel deployment. Payload migrations are not reversed by that.
- Payload schema: prefer rolling forward. `payload migrate:down` rolls back the last batch ([Payload migrations](https://payloadcms.com/docs/database/migrations)); this repo has no package script for it. Run it from `packages/payload` with `PAYLOAD_CONFIG_PATH=src/payload.config.ts` only after reading that migration's `down`, because #64's drops the billing tables and their rows.
- Mobile: no OTA updates, so roll back by halting the phased release or rollout and promoting the previous build.
- Medusa: redeploy the previous server and worker images.
