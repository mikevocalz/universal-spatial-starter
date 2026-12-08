# Test mode

[Release index](README.md) · [Deploy checklist](DEPLOY-CHECKLIST.md) · [Testing strategy](TESTING-STRATEGY.md) · [Rebranding](REBRANDING.md) · [Environments](../ENVIRONMENT.md)

How to exercise each provider without real money and without production data. Every provider is off until its key is set and runs in test or sandbox mode once it is; the live switches are owner-only ([deploy checklist, section 7](DEPLOY-CHECKLIST.md#7-test-to-live-owner-only)). Every key below is a test or sandbox key; the local files to put them in are in [docs/ENVIRONMENT.md](../ENVIRONMENT.md) (`pnpm env:init` writes `.env.local`). Values are shapes like `sk_test_...`; never paste a real key into a doc, an issue or a chat.

## Local ports

| Service | URL |
| --- | --- |
| Web, and Payload at `/payload-api` | `http://localhost:3000` |
| Payload admin (`apps/admin-vite`) | `http://localhost:5174/admin` |
| Medusa | `http://localhost:9000`, admin at `/app` |

## Stripe

One Stripe account in test mode serves both integrations. Medusa takes payments; Payload and Better Auth keep the Stripe customer in step with the user. Each has its own webhook endpoint and its own signing secret ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md)).

### Keys

| Variable | Value | Where |
| --- | --- | --- |
| `STRIPE_API_KEY` | `sk_test_...` or `rk_test_...` | `apps/medusa/.env` |
| `STRIPE_WEBHOOK_SECRET` | the `whsec_...` printed by the Medusa `stripe listen` below | `apps/medusa/.env` |
| `STRIPE_SECRET_KEY` | the same account's `sk_test_...` or `rk_test_...` | root `.env.local` |
| `STRIPE_WEBHOOKS_SIGNING_SECRET` | the `whsec_...` printed by the Payload `stripe listen` below | root `.env.local` |

For a dedicated local sandbox without Stripe Tax, set `MEDUSA_STRIPE_TAX_LOCAL_FALLBACK=true` in `apps/medusa/.env` and rerun `pnpm --filter medusa seed`. This keeps sandbox card payments on Stripe and uses Medusa tax rules only on a local database. It is not a Stripe Tax test and is rejected for hosted databases, production, and live keys.

Leave `STRIPE_LIVE_MODE` and `STRIPE_ALLOW_LIVE_MODE` unset. Both readers refuse a live key without them ([apps/medusa/src/env.ts](../../apps/medusa/src/env.ts), [stripe/env.ts](../../packages/payload/src/stripe/env.ts)). Key types: [Stripe API keys](https://docs.stripe.com/keys).

### Forward webhooks with the Stripe CLI

Run two `stripe listen` processes, one per endpoint. `--forward-to` needs an explicit `--events` list, so each process forwards only its own events ([stripe listen](https://docs.stripe.com/cli/listen)).

Medusa (payments):

```sh
stripe listen \
  --forward-to localhost:9000/hooks/payment/stripe_stripe \
  --events payment_intent.created,payment_intent.processing,payment_intent.requires_action,payment_intent.amount_capturable_updated,payment_intent.partially_funded,payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled
```

Payload and Better Auth (customers):

```sh
stripe listen \
  --forward-to localhost:3000/payload-api/auth/stripe/webhook \
  --events customer.created,customer.updated,customer.deleted
```

Each prints a `whsec_...` signing secret. Put each in its own variable from the table above, then restart that server. The secret stays the same across restarts of `stripe listen` for the same account; `stripe listen --print-secret` prints it again.

Medusa's path is `/hooks/payment/{provider id}`. The provider is registered with id `stripe`, so its id is `stripe_stripe` ([medusa-config.ts](../../apps/medusa/medusa-config.ts), [Medusa Stripe provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe)). The event list is the eight that `@medusajs/payment-stripe` 2.23.1 acts on; Medusa's page lists four of them.

### Test cards

From [Stripe testing](https://docs.stripe.com/testing). Use any future expiry, such as 12/34, and any three-digit CVC.

| Card | Result |
| --- | --- |
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 3220` | Asks for 3D Secure; complete it to succeed |
| `4000 0084 0000 0027` | Asks for 3D Secure |
| `4000 0000 0000 0002` | Declined |

Checkout authorises only (`capture: false` in `stripeOptions`), so a good card leaves the PaymentIntent as `requires_capture` and Medusa marks the payment authorised on `payment_intent.amount_capturable_updated`. Capture happens later, from the Medusa admin.

### Without Stripe

With no `STRIPE_API_KEY`, a local Medusa offers only the system provider `pp_system_default`, which needs no card and is allowed only against a local database ([payment-providers.ts](../../apps/medusa/src/payment-providers.ts)). The storefront's explicit demo mode is a separate fixture and does not verify a payment provider.

For a real Stripe sandbox checkout, configure the web or app Medusa and `pk_test_` variables in [deploy checklist section 2.6](DEPLOY-CHECKLIST.md#26-storefront-commerce-clients-acmecommerce). In the shared [checkout screen](../../packages/app/screens/commerce/CheckoutScreen.tsx), open the payment step of a bag from a region that offers `pp_stripe_stripe`. The web uses Stripe's Payment Element and native uses PaymentSheet for the session Medusa opens. Test once as a guest and once signed in. Check the initial authorization, then use the test-mode Medusa admin to capture and refund. Verify the order and stock in Medusa and the corresponding webhook and payment state in the Stripe sandbox. Declined cards and redirected authentication should not create duplicate orders.

## RevenueCat

Studio+ is one entitlement (`studio_plus`), one offering (`studio_plus_default`) and one annual package (`$rc_annual`) ([plans.ts](../../packages/billing/src/plans.ts)). Full store setup: [docs/billing/revenuecat.md](../billing/revenuecat.md). RevenueCat's overview: [Sandbox testing](https://www.revenuecat.com/docs/test-and-launch/sandbox).

### Keys

| Variable | Sandbox value |
| --- | --- |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | `appl_...` (the same key serves sandbox and production; the store decides) |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | `goog_...` |
| `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` | `rcb_sb_...` only; a plain `rcb_` key is refused |

In development builds a `test_...` key is accepted on any platform and points at RevenueCat's Test Store, which needs no store account ([key-policy.ts](../../packages/billing/src/key-policy.ts), [Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store)). Any `sk_` or `atk_` key in an app variable is refused.

### iOS

Two options ([Apple App Store sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox/apple-app-store)):

- **StoreKit configuration file.** Add one to the Xcode scheme with the product `atelier_studio_plus_annual` ([Setting up StoreKit testing in Xcode](https://developer.apple.com/documentation/xcode/setting-up-storekit-testing-in-xcode)). Upload its certificate to RevenueCat so RevenueCat can validate the receipts.
- **Sandbox Apple Account.** Create one in App Store Connect ([Create a sandbox Apple Account](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/create-a-sandbox-apple-account)) and sign in to it on the test device as that page describes. TestFlight builds also buy in sandbox.

In sandbox a one-year subscription renews every hour (daily in TestFlight).

### Android

Add the tester's Google account as a license tester in Play Console ([license testing](https://support.google.com/googleplay/android-developer/answer/6062777?hl=en), [test Google Play Billing](https://developer.android.com/google/play/billing/test)). Upload a signed build to a closed testing track, have the tester accept the opt-in link, and install from Play. RevenueCat's guide uses a closed track ([Google Play sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox/google-play-store)). A one-year subscription renews every 30 minutes, up to six times.

### Web Billing

Connect a Stripe test account (or a claimable sandbox) to RevenueCat Web Billing, create the web product `atelier_studio_plus_annual`, and use the `rcb_sb_` key. Stripe test cards work at the checkout. A yearly product renews every 60 minutes, up to six times. Do not share sandbox purchase links ([Web Billing testing](https://www.revenuecat.com/docs/web/web-billing/testing), [Web Billing products](https://www.revenuecat.com/docs/web/web-billing/product-setup)).

### Server side

To see sandbox purchases reach Payload locally, expose `localhost:3000` with a tunnel, point the RevenueCat webhook at `{tunnel}/payload-api/webhooks/revenuecat` with the Authorization header set to `REVENUECAT_WEBHOOK_AUTH_HEADER`, and set `REVENUECAT_SECRET_API_KEY` to a v1 `sk_...` key ([RevenueCat webhooks](https://www.revenuecat.com/docs/integrations/webhooks)). Sandbox events count locally. On any `NODE_ENV=production` server, Vercel Preview included, they count only with `REVENUECAT_ALLOW_SANDBOX=true` ([revenuecat/env.ts](../../packages/payload/src/revenuecat/env.ts)). Steps and response codes: [docs/billing/webhooks.md](../billing/webhooks.md).

## PostHog

Use separate PostHog projects for development, staging and production, so test events never mix with real ones ([multiple environments](https://posthog.com/tutorials/multiple-environments), [projects](https://posthog.com/docs/settings/projects)).

- [ ] Create a development project. Put its `phc_...` key in `NEXT_PUBLIC_POSTHOG_KEY` and `EXPO_PUBLIC_POSTHOG_KEY`, and its region host in the `*_POSTHOG_HOST` names.
- [ ] Set `POSTHOG_SERVER_KEY` to a separate server-only project's key if you test revenue events; otherwise the server falls back to the public key.
- [ ] Consent is required by default, so nothing is sent until consent is granted in the app.
- [ ] Provision the dashboards into the dev project first: `pnpm --filter @acme/analytics dashboards:provision` prints the plan; add `--apply` with `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` and `POSTHOG_API_HOST` in your shell.

Without a key, analytics is off and reports `unconfigured`. Setup details: [docs/analytics/posthog.md](../analytics/posthog.md), [Next.js](https://posthog.com/docs/libraries/next-js), [React Native](https://posthog.com/docs/libraries/react-native).

## Sentry

Use a development project, or the `atelier-mobile` and `atelier-web` projects with `environment` `development` and filtering by environment ([environments](https://docs.sentry.io/concepts/key-terms/environments/)). `APP_ENV` sets the environment; in development traces and profiles sample at 1.0.

- [ ] Set `EXPO_PUBLIC_SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN` to the dev project's DSN. Leave `SENTRY_AUTH_TOKEN` unset locally; uploads are skipped and builds still pass.
- [ ] To test source maps and symbols, build a `preview` EAS profile or a Vercel Preview with the token set, raise a test error, and check that the stack shows source lines ([Expo source maps](https://docs.sentry.io/platforms/react-native/guides/expo/sourcemaps/uploading/expo/), [Next.js source maps](https://docs.sentry.io/platforms/javascript/guides/nextjs/sourcemaps/)).

Without a DSN, observability is off and reports `unconfigured`. Details: [docs/observability/sentry.md](../observability/sentry.md).

## Reading the status of each provider

### Admin Health view

Sign in to the Payload admin. The dashboard has a **Health** widget with one row per provider ([HealthWidget.tsx](../../packages/payload/src/admin/HealthWidget.tsx), [providers.ts](../../packages/payload/src/admin/providers.ts)).

| Label | Meaning |
| --- | --- |
| Configured | The server has the variables this provider needs |
| Not configured | None are set; the feature is off, which is expected in test mode |
| Misconfigured | Some are set but not all, or a value is wrong, such as a live Stripe key without the opt-in |

| Row | Detail shown when configured |
| --- | --- |
| Stripe (customers) | `test mode` or `live mode` |
| Medusa (catalog, carts, orders, payments) | Storefront calls go to Medusa; otherwise the in-memory demo store |
| RevenueCat | Webhook and REST key set, and whether sandbox events are allowed or ignored |
| Sentry | A DSN is set |
| PostHog | A project key is set |

The configuration rows read the server's environment. "Configured" does not mean the provider answered, that a webhook is registered, or that keys work. When the related IDs are set, rows link to their provider dashboards. Separate [search](../integrations/catalog-search.md) and [business notification](../adr/0021-order-messaging-outbox.md) rows can show operational signals. Index reachability is not a search freshness check, and an observed notification receipt is not a new delivery test.

To check that services answer:

- Payload and Better Auth: `GET http://localhost:3000/payload-api/auth/ok` returns `{ "ok": true }`.
- Medusa: `GET http://localhost:9000/health`.
- Webhooks: the admin Overview counts `webhook-events` rows by state. A failed webhook also reaches Sentry under the `webhooks` domain when the web server has a DSN ([deploy checklist](DEPLOY-CHECKLIST.md#webhook-failures-in-sentry)).

### Client status values

The apps report each provider's state with these values. None of them claims a provider is live.

| Package | Values | Source |
| --- | --- | --- |
| `@acme/observability` | `unconfigured`, `loading`, `ready`, `error` | [hub-state.ts](../../packages/observability/src/hub-state.ts) |
| `@acme/analytics` | `unconfigured`, `awaiting-consent`, `opted-out`, `loading`, `ready`, `error` | [types.ts](../../packages/analytics/src/core/types.ts) |
| `@acme/billing` | `unconfigured`, `configuring`, `ready`, `error` | [types.ts](../../packages/billing/src/types.ts) |
| Storefront checkout | The shared screen uses the payment providers offered by Medusa and enables Stripe only with a test publishable key. A local test or demo payment does not verify Stripe. | [CheckoutScreen.tsx](../../packages/app/screens/commerce/CheckoutScreen.tsx) |

`ready` means the SDK started with the key it was given. It says nothing about the account behind the key.
