# RevenueCat setup: Studio+

The code side is done in `@acme/billing` and `@acme/entitlements` (ADR 0014). This page is the dashboard side. Everything below is **sandbox**: the client refuses live web keys and secret keys until the go-live steps at the end.

Identifiers (must match `packages/billing/src/plans.ts`):

| Thing | Identifier |
| --- | --- |
| Entitlement | `studio_plus` |
| Offering (set as current) | `studio_plus_default` |
| Package | `$rc_annual` (RevenueCat's Annual package type) |
| App Store product | `atelier_studio_plus_annual` (auto-renewable subscription, 1 year) |
| Google Play subscription | `atelier_studio_plus`, base plan `annual` (auto-renewing, 1 year) |
| Web Billing product | `atelier_studio_plus_annual` (subscription, 1 year) |

Price: $79.99 a year in each store (owner decision 8, revised 2026-11-29). Set it per storefront in the stores; the app only displays what the store returns.

## 1. App Store Connect

1. Agreements, Tax and Banking: the Paid Apps agreement must be active, or StoreKit returns no products.
2. Create a subscription group "Studio+", then the auto-renewable subscription `atelier_studio_plus_annual`, duration 1 year, price $79.99 (USD base; let Apple derive the other storefronts or set them).
3. Add the localized display name and description, and a review screenshot of the plans screen.
4. Turn on Billing Grace Period (16 days is a reasonable start): the app's `grace_period` state depends on it.
5. Create an In-App Purchase key (Users and Access → Integrations → In-App Purchase) and upload it to RevenueCat with the issuer id. Add App Store Server Notifications V2 pointing at the URL RevenueCat shows.
6. Sandbox testers: Users and Access → Sandbox. Test on a development build. Expo Go is not supported: `apps/mobile/metro.config.js` stubs RevenueCat's browser mode (its Preview API mode: `react-native-purchases`' `./browser/nativeModule` and `@revenuecat/purchases-js-hybrid-mappings`) on ios and android to keep about 1 MB of `@revenuecat/purchases-js` out of the native bundles, and the stub throws if anything calls it.

## 2. Google Play Console

1. Upload a signed build with the `com.android.vending.BILLING` permission (react-native-purchases adds it) to an internal testing track; products cannot be created before that.
2. Monetize → Subscriptions → create `atelier_studio_plus`, base plan `annual`, auto-renewing, 1 year, $79.99.
3. Turn on grace period and account hold for the base plan: they produce the `grace_period` and `billing_issue` states.
4. Create a service account with the Play Developer API, grant it financial access, and upload the JSON to RevenueCat. Turn on Real-time developer notifications with the Pub/Sub topic RevenueCat gives.
5. License testers: Settings → License testing.

## 3. RevenueCat project

1. One project, "ATELIER". Add the App Store app, the Play Store app and a Web Billing app.
2. Products: import the three products above.
3. Entitlement `studio_plus`; attach all three products.
4. Offering `studio_plus_default`, mark it **current**, add the `$rc_annual` package with each platform's product.
5. Paywall: design one for the `studio_plus_default` offering in Paywalls. iOS and Android present it from PremiumGate with `presentPaywallIfNeeded` for `studio_plus`; without one (or on the web and headsets) the app opens its own plans screen.
6. Customer Center: configure it (Tools → Customer Center) for manage, cancel and refund-request flows on iOS and Android. If it cannot open, Manage subscription falls back to `managementURL`, then the store's subscription page.
7. Project settings → Restore behavior: **Transfer if there are no active subscriptions**. A restore on a second account then moves a lapsed purchase but never takes an active one away from the account that has it.
8. API keys: copy the public app-specific keys (`appl_…`, `goog_…`) and the Web Billing keys for sandbox and production. Keep live keys on the production host.

## 4. Web Billing with Stripe

1. In RevenueCat, Web Billing → connect a Stripe account. Set up sandbox purchases first, then connect live processing for production; RevenueCat Billing runs its own checkout with Stripe as the gateway.
2. Create the web product `atelier_studio_plus_annual` at $79.99 a year and attach it to the entitlement and the offering.
3. Customer portal: RevenueCat Billing hosts it and puts its link in `managementURL`; the web Membership screen opens it from "Manage billing".
4. The Better Auth Stripe plugin (a later PR) uses Stripe for physical orders only. It does not create Studio+ prices or products.

## 5. Environment variables

The names are fixed by the shared brief; values go in each host's settings, never in git.

| Variable | Where | Value now |
| --- | --- | --- |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | EAS / local `.env` | `appl_…` public key (or `test_…` Test Store key, development builds only) |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | EAS / local `.env` | `goog_…` public key (or `test_…`, development only) |
| `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY` | Vercel / local `.env` | `rcb_sb_…` in test deployments, `rcb_…` in production |
| `REVENUECAT_SECRET_API_KEY` | server only | `sk_…`; the client refuses it if it ever reaches a public variable |
| `REVENUECAT_WEBHOOK_AUTH_HEADER` | server only | the Authorization value set on the RevenueCat webhook |

No key set: the app builds and runs, billing reports `unconfigured`, development builds warn once, and the Membership screen says membership is not set up in this build.

## 6. Webhook and server check

RevenueCat → Integrations → Webhooks, pointing at `/payload-api/webhooks/revenuecat` on the storefront with `REVENUECAT_WEBHOOK_AUTH_HEADER`. The handler dedupes on event `id`, then reads the customer (`GET /v1/subscribers/{app_user_id}` or API v2) instead of trusting the event body, and serves `GET /payload-api/entitlements/me` (contract in `packages/entitlements/src/contract.ts`). There is no REFUND event: a refund is `CANCELLATION` with `cancel_reason: CUSTOMER_SUPPORT`, after which the entitlement is inactive. Look customers up by `original_app_user_id` and `aliases` (anonymous ids alias to the account after sign-in).

## 7. Going live

1. On the production deployment, set the production web public key. Preview deployments accept sandbox keys. The build also requires the server refetch secret and webhook authorization header before accepting a live key. A self-hosted production build must explicitly set APP_ENV=production. Rebuild after changing the public key.
2. Verify /legal/terms and /legal/privacy on the storefront. Native links use EXPO_PUBLIC_APP_URL. Set ATELIER_POLICY_CONTACT_EMAIL to the monitored policy inbox when provisioned.
3. Switch Stripe to live mode in RevenueCat Web Billing.
4. Confirm the webhook and server check are deployed, so the server answer replaces the SDK hint.

## Complimentary annual access

In the staff admin’s Entitlements collection, select the verified customer, choose `studio_plus`, set source to `admin`, enable active and enter the end date. This grants access without creating a payment or renewal. Check existing paid access and grants first. The Membership screen displays the end date for the gift.
