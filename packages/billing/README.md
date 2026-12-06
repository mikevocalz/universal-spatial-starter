# @acme/billing

RevenueCat behind one `BillingAdapter`, for the Studio+ membership (ADR 0014, setup in `docs/billing/revenuecat.md`).

| Entry | What it holds | Loads an SDK |
| --- | --- | --- |
| `@acme/billing` | Plan config (`STUDIO_PLUS`, `BILLING_PLANS`), types, surface and capability rules, key policy, CustomerInfo normalisation, error mapping, the unavailable adapter | No. Safe in Node, tests and server code |
| `@acme/billing/adapter` | `createBillingAdapter()`: picks the adapter for this build | Only after a key passes the policy, through a dynamic import |

## Adapters

| Surface | When | Adapter | Capabilities |
| --- | --- | --- | --- |
| `app_store` | iOS, iPadOS | `react-native-purchases` 12.0.0 + `-ui` 12.0.0 | purchase, restore, native paywall (`presentPaywallIfNeeded`), Customer Center; manage falls back to `managementURL`, then the store's subscription page |
| `play_store` | Android phones, tablets, foldables, Android XR | same | same |
| `web_billing` | Browsers | `@revenuecat/purchases-js` 1.79.0, lazy-loaded | purchase, CustomerInfo, Web Billing portal link |
| `xr_account_only` | Meta Horizon OS, PICO, native visionOS (from `@acme/spatial/xr-host`) | unavailable, status `ready` | none: status comes from the server, no purchase, no outbound link |
| `none` | No key, a refused key, an unknown platform | unavailable, status `unconfigured` or `error` | none |

Everything an adapter returns is a hint for the UI. Access is decided by the backend; see `@acme/entitlements`.

## Environment

No new variables. The adapter reads the names fixed by the shared brief:

- `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`: `appl_…`, or `test_…` (Test Store) in development builds only.
- `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`: `goog_…`, or `test_…` in development builds only.
- `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY`: `rcb_sb_…` (Web Billing sandbox), or a live `rcb_…` key on the production storefront.

`REVENUECAT_SECRET_API_KEY` and `REVENUECAT_WEBHOOK_AUTH_HEADER` are server-only and unused here. The key policy refuses `sk_`/`atk_` keys, live `rcb_` web keys outside production, Test Store keys outside development and a key for the wrong platform; a refused key gives status `error` and one development warning that names the variable, never its value. A missing key gives `unconfigured`, and the app runs normally.

The web adapter also refuses to run if RevenueCat reports a production key (`isSandbox()`). Going live means changing `key-policy.ts` and that check in one reviewed change (`docs/billing/revenuecat.md` §7).

## Identity

- `configure({ appUserId })` and `logIn(appUserId)` take the Better Auth user id as an opaque string. This package never imports the auth client.
- Signed out, RevenueCat uses an anonymous id. On the web the anonymous id is kept in `localStorage` (`acme.billing.anonymous-id`, RevenueCat's own random `$RCAnonymousID:` value) so a guest purchase survives a reload; sign-in aliases it to the account with `identifyUser`.
- RevenueCat project setting: **Transfer if there are no active subscriptions**. Restoring on a second account moves a purchase only when the first account has no active subscription, and the `TRANSFER` webhook tells the server.

## Logging

Native sets RevenueCat's log level to `WARN` so debug lines (app user ids, receipts) stay out of device logs; web uses `LogLevel.Warn`. Errors leave the package as `BillingError` with a code; SDK messages are for engineering only and never reach the screen.

## Adding a monthly plan

Add `{ id: '$rc_monthly', period: 'P1M', appleProductId, googleProductId, webProductId }` to `STUDIO_PLUS.packages`, create the products in each store and add the package to the `studio_plus_default` offering. The plans screen lists every configured package the offering returns, with the store's price.

## Tests

`pnpm --filter @acme/billing test`: surface selection (including Quest and PICO never assuming Play Billing), key policy, adapter planning with no key, normalisation of both SDKs' CustomerInfo shapes, error codes.
