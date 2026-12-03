# ATELIER local setup

**Universal Spatial Starter**, local development only. No production keys, real payments, paid builds, or deployments were used. Last verified November 30, 2026.

## Provider projects

| Provider | Configured for this starter | Verification |
| --- | --- | --- |
| Stripe | [ATELIER Local sandbox](https://dashboard.stripe.com/acct_1UhZWM1OLLJ9AAQA/test/dashboard) under William Allen. No settings or data copied from live. Browser/native publishable key, Medusa and Payload server key, and both local webhook signing values. | The storefront API completed guest catalog → bag → parcel → Stripe test authorization → Medusa order → receipt reload. Local Medusa returned HTTP 200 for the test webhooks. The authorization was canceled without capture; the browser Payment Element and native PaymentSheet were not exercised. |
| RevenueCat | [ATELIER Test Store](https://app.revenuecat.com/projects/09315fca/overview). Studio+: `studio_plus` entitlement, current `studio_plus_default` offering, `$rc_annual` package, and `atelier_studio_plus_annual` at **$79.99/year** in Test Store. Active subscriptions are not transferred to another app user. Test Store SDK key for web, iOS, and Android, plus a server-only subscriber readback key. | The Test Store returned the exact current offering and annual product. The server key read a synthetic subscriber. Purchase and restore on a signed device, and hosted webhook delivery, were not tested. |
| PostHog | [ATELIER Development](https://us.posthog.com/project/779375/activity/events) in its own ATELIER organization, separate from MoyoLearn. One client token for web and native. No paid plan, session replay, heatmaps, or automatic interaction capture was enabled during setup. | The synthetic `atelier_setup_smoke` event appeared in the project's Events view. The app's normal analytics still follows user consent. |
| Sentry | [atelier-web](https://5th-galaxy-studios.sentry.io/projects/atelier-web/) for Next.js and server reporting, and [atelier-mobile](https://5th-galaxy-studios.sentry.io/projects/atelier-mobile/) for React Native. Both in 5th Galaxy Studios, with separate DSNs. No new alert rules, plan upgrade, or release upload token. | Both projects accepted one synthetic development error through their ingestion endpoints. No real user data was sent. |

## Start development

1. In the local `universal-spatial-starter` repo, use Node **24.22.3** and pnpm **12.22.0**. Keep Postgres running. The two local ATELIER databases were migrated and seeded. All 12 Payload migrations applied, and all 51 Medusa products synced into Payload. No Redis is needed.
2. Run `pnpm dev:stack` from the repo. Open [Shop](http://localhost:3000/shop) or the [Payload admin](http://localhost:5174/admin). [Medusa Admin](http://localhost:9000/app) is separate. Metro normally listens on port 8081.
3. Stripe Tax is not active in the new sandbox. Local Medusa tax rules are enabled solely for this dev checkout via `MEDUSA_STRIPE_TAX_LOCAL_FALLBACK=true`. The override is rejected with a live Stripe key, a hosted database or production. It does not verify tax amounts.
4. For local Stripe webhook forwarding, run `node tooling/listen-stripe-sandbox.mjs` in a second terminal. It reads the existing local sandbox key, forwards only payment and customer test events to localhost, and redacts keys from its output. Stop it with Ctrl+C. [Event details](../../../docs/release/TEST-MODE.md#forward-webhooks-with-the-stripe-cli).
5. For native, run a local development build, not Expo Go. Test Store keys must **never** be used in a release build. See [RevenueCat Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store). The iOS app compiled and opened on an isolated iPhone Duo Simulator after the SwiftUI navigation fix; 24 native render tests passed. The right rail belongs on foldables, including their closed cover screen, and on tablets. Ordinary phones use native bottom tabs. The full native guest checkout and physical-device AR were not verified.

The actual keys are already stored in gitignored, owner-readable local settings. Argent detects the project-local entries. Keep those files private and **do not overwrite them with the examples, paste them into chat, or commit them**. The root config holds web/native SDK settings and server-only settings; `apps/medusa/.env` holds the Medusa database and Stripe server settings. The existing examples list names only.

## Before staging or production

- Exercise the payment form itself on web and native, including a declined card, 3DS, and a real Stripe Tax quotation in an isolated sandbox with a complete shipping address. The successful Stripe authorization through the storefront API does not cover those cases.
- Connect Apple and Google sandbox storefronts, run purchase and restore on signed builds, and register a dedicated HTTPS **staging** RevenueCat webhook for Payload. The local authorization header is configured, but RevenueCat cannot deliver directly to localhost. Test Store on web does not prove the separate Stripe-backed RevenueCat Web Billing gateway.
- Keep production analytics and errors out of the development projects. No production credentials, project linking, release, or charges were authorized here. The [release checklist](../../../docs/release/DEPLOY-CHECKLIST.md) covers the separate go-live work.
