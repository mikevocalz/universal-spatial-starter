# Release readiness

[Docs index](../README.md) · [Testing](../TESTING.md)

What to set, test and change before this starter ships as your own product.

| Doc | Use it to |
| --- | --- |
| [Deploy checklist](DEPLOY-CHECKLIST.md) | Set every environment variable per host and environment, run migrations in order, register the three webhooks, upload Sentry symbols, set up store products, and agree rollback triggers. Includes the owner-only switch to live mode. |
| [Testing strategy](TESTING-STRATEGY.md) | See each test layer, how to run it, what it needs, and what CI does not cover. |
| [Test mode](TEST-MODE.md) | Run Stripe, RevenueCat, PostHog and Sentry against test and sandbox accounts, and read the admin Health view. |
| [Rebranding](REBRANDING.md) | Replace the ATELIER name, theme, membership ids, seeds and release names. |

## Provider status

What the code does today. "Off until set" means the app runs without the provider and reports it as unconfigured; no provider account, key, product or webhook is created by this repo, and none is set up for you.

| Provider | Used for | Code | Default state | Test mode | Live mode |
| --- | --- | --- | --- | --- | --- |
| Sentry | Errors, traces, release health | `@acme/observability` ([ADR 0017](../adr/0017-sentry-observability.md)) | Off until a DSN is set | Dev project or `development` environment | No code switch; production DSN and alerts |
| PostHog | Product analytics, experiments | `@acme/analytics`, `@acme/experimentation` ([ADR 0013](../adr/0013-posthog-analytics.md)) | Off until a key is set; consent required | Separate dev project | No code switch; production project |
| RevenueCat | Studio+ membership on iOS, Android and web | `@acme/billing`, `@acme/entitlements` ([ADR 0014](../adr/0014-revenuecat-membership.md)); server sync in #64 ([ADR 0016](../adr/0016-entitlements-and-billing-sync.md)) | Off until keys are set | Store sandboxes, Test Store, Web Billing sandbox | Web needs a reviewed code change; owner only |
| Stripe via Medusa | Storefront payments | `apps/medusa`; storefront adapter `@acme/commerce` in #63 ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md)) | Off until `STRIPE_API_KEY` is set; local Medusa uses the system provider | Test keys and `stripe listen` | `STRIPE_LIVE_MODE=true` and a live key; owner only |
| Stripe via Better Auth | Stripe customer per user | `packages/payload/src/stripe/` in #63 | Off until both variables are set | Test keys and `stripe listen` | `STRIPE_ALLOW_LIVE_MODE=true` and a live key; owner only |

Rows tagged #63 and #64 refer to [#63](https://github.com/mikevocalz/universal-spatial-starter/pull/63) (`feat/commerce-stripe`) and [#64](https://github.com/mikevocalz/universal-spatial-starter/pull/64) (`feat/entitlements-sync`). ADR 0015 and ADR 0016 and the `#63`/`#64` file links in these docs resolve once those PRs merge.

A provider reported as `ready` or "Configured" has a key or DSN set. That is not proof that the account behind it is set up or that a webhook reaches the server. Use [TEST-MODE.md](TEST-MODE.md) to check each one end to end.
