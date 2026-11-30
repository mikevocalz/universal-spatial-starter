# Release readiness

[Docs index](../README.md) · [Testing](../TESTING.md) · [Environments](../ENVIRONMENT.md) · [Deployment](../DEPLOYMENT.md)

What to set, test and change before this starter ships as your own product. Host setup is in [docs/DEPLOYMENT.md](../DEPLOYMENT.md) and every variable is in [docs/ENVIRONMENT.md](../ENVIRONMENT.md); these pages add the provider steps.

| Doc | Use it to |
| --- | --- |
| [Deploy checklist](DEPLOY-CHECKLIST.md) | Set every environment variable per host and environment, run migrations in order, register the three webhooks, upload Sentry symbols, set up store products, and agree rollback triggers. Includes the owner-only switch to live mode. |
| [Testing strategy](TESTING-STRATEGY.md) | See each test layer, how to run it, what it needs, and what CI does not cover. |
| [Test mode](TEST-MODE.md) | Run Stripe, RevenueCat, PostHog and Sentry against test and sandbox accounts, and read the admin Health view. |
| [ATELIER local setup](ATELIER-LOCAL-SETUP.md) | See the connected development projects, start the local storefront, and distinguish verification from production readiness. |
| [Rebranding](REBRANDING.md) | Replace the ATELIER name, theme, membership ids, seeds and release names. |

## Provider status

What the code does today. "Off until set" means the app runs without the provider and reports it as unconfigured; no provider account, key, product or webhook is created by this repo, and none is set up for you.

| Provider | Used for | Code | Default state | Test mode | Live mode |
| --- | --- | --- | --- | --- | --- |
| Sentry | Errors, traces, release health | `@acme/observability` ([ADR 0017](../adr/0017-sentry-observability.md)) | Off until a DSN is set | Dev project or `development` environment | No code switch; production DSN and alerts |
| PostHog | Product analytics, experiments | `@acme/analytics`, `@acme/experimentation` ([ADR 0013](../adr/0013-posthog-analytics.md)) | Off until a key is set; consent required | Separate dev project | No code switch; production project |
| RevenueCat | Studio+ membership on iOS, Android and web | `@acme/billing`, `@acme/entitlements` ([ADR 0014](../adr/0014-revenuecat-membership.md)); server sync in `packages/payload` ([ADR 0016](../adr/0016-entitlements-and-billing-sync.md)) | Off until keys are set | Store sandboxes, Test Store, Web Billing sandbox | Web needs a reviewed code change; owner only |
| Stripe via Medusa | Storefront payments | `apps/medusa`; storefront adapter `@acme/commerce` ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md)), used by the storefront | Off until `STRIPE_API_KEY` is set; local Medusa uses the system provider | Test keys and `stripe listen` | `STRIPE_LIVE_MODE=true` and a live key; owner only |
| Stripe via Better Auth | Stripe customer per user | `packages/payload/src/stripe/` | Off until both variables are set | Test keys and `stripe listen` | `STRIPE_ALLOW_LIVE_MODE=true` and a live key; owner only |

All of these are in the code: Sentry ([#68](https://github.com/mikevocalz/universal-spatial-starter/pull/68)), PostHog ([#69](https://github.com/mikevocalz/universal-spatial-starter/pull/69)), RevenueCat ([#70](https://github.com/mikevocalz/universal-spatial-starter/pull/70)) with its server sync ([#64](https://github.com/mikevocalz/universal-spatial-starter/pull/64)), Stripe and commerce ([#63](https://github.com/mikevocalz/universal-spatial-starter/pull/63)), and the env templates ([#60](https://github.com/mikevocalz/universal-spatial-starter/pull/60)). Every one is in test or sandbox mode by default.

Not wired yet, by choice or pending an owner decision:

- **Stripe release verification.** Web and native storefronts now use the Medusa adapter. The local storefront API completed a sandbox card authorization, order, and receipt reload, with HTTP 200 for the Stripe webhooks. The web/native payment UIs, 3DS and actual Stripe Tax remain separate checks.
- **Client membership events.** The entitlements store emits `paywall_viewed`, `premium_feature_selected` and `subscription_checkout_started` in the analytics registry's shape through `onEvent`, but no app passes `onEvent` to `MembershipProvider`, so they do not reach PostHog.
- **Server billing events.** The RevenueCat webhook builds registry server events, but `onServerEvent` is not wired to PostHog; that needs a consent decision ([deploy checklist](DEPLOY-CHECKLIST.md#server-events-to-posthog-owner-decision)). Webhook failures do go to Sentry ([deploy checklist](DEPLOY-CHECKLIST.md#webhook-failures-in-sentry)).

A provider reported as `ready` or "Configured" has a key or DSN set. That is not proof that the account behind it is set up or that a webhook reaches the server. Use [TEST-MODE.md](TEST-MODE.md) to check each one end to end.
