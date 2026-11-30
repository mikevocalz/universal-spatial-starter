# @acme/commerce

The storefront's commerce interface. One typed `CommerceProvider` that the app calls for products, carts, quotes, checkout and order status, with two backends behind it:

- **Medusa** (`@medusajs/js-sdk`), when `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` are set. The backend is `apps/medusa` ([ADR 0012](../../docs/adr/0012-medusa-backend.md)).
- **Demo**, an in-memory store, when neither is set. Its three products use the handles, titles, SKUs and prices that `pnpm --filter medusa seed:catalog` gives the same pieces (`form-lounge-chair`, `quarry-side-table`, `halo-floor-lamp`), so a page that joins Payload content on `handle` works in both modes; the stock is demo stock. `state()` answers `{ status: 'unconfigured', mode: 'demo' }` and the UI must say it is a demo. No money moves.

If only one of the two is set, or a value is malformed, `state()` answers `error` and every call throws `CommerceError('unconfigured')`, so a half-set environment never shows demo data as real.

The boundary with Stripe, Better Auth and Medusa is in [ADR 0015](../../docs/adr/0015-commerce-and-stripe-boundary.md).

## Rules

- The client never sends a price. Lines are `{ variantId, quantity }`; every amount comes back from the backend as integer minor units with a currency. Medusa answers major units (`1250` for $1,250.00, `docs/evidence/P3-0/AUDIT.md` F2), and the adapter converts them.
- Errors are `CommerceError` with a `code`: `unconfigured`, `not_found`, `invalid_input`, `out_of_stock`, `conflict`, `not_ready`, `payment_failed`, `unsupported`, `unauthorized`, `network` or `backend`. Medusa's own message is kept in the error for a 400 or 409 answer (what was wrong with the request, such as stock or a completed cart), for the app to log; show the user a message chosen by `code`. Every other status gets a fixed message.
- Nothing on the client marks an order paid. After the Payment Element or PaymentSheet reports that Stripe accepted the attempt, call `pollOrderStatus(provider, cartId)` and show what it answers. `timedOut: true` means "we are still confirming", not a failure.

## Configuration

This module never reads `process.env`; each app passes its own literal reads, because bundlers inline only literal `process.env.NEXT_PUBLIC_*` and `process.env.EXPO_PUBLIC_*` reads.

```ts
import { createCommerce, readCommerceEnv } from '@acme/commerce';

const commerce = createCommerce(
  readCommerceEnv({
    MEDUSA_BACKEND_URL: process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL,
    MEDUSA_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
    MEDUSA_REGION_ID: process.env.NEXT_PUBLIC_MEDUSA_REGION_ID,
  }),
  // getAuthToken: async () => { const t = await commerceSession.token(); return t.ok ? t.data : null; },  // from M2 (#67)
  { onError: (domain, error, context) => report(domain, error, context) },
);
```

`getAuthToken` returns the signed-in shopper's Medusa customer token, or `null` for a guest. That token comes from M2's exchange ([#67](https://github.com/mikevocalz/universal-spatial-starter/pull/67)): `createCommerceSession(...).token()` in `packages/auth` trades the Better Auth JWT for a Medusa token at `POST /store/identity/session`. Never pass the Better Auth JWT itself: Medusa does not accept it as a bearer token. Without `getAuthToken`, every cart is a guest cart. `onError` is called only for `backend` and `network` failures, with `{ method, code }`; it never receives a cart, address, email or client secret.

### New environment variables

Every name below is in the three root templates (`.env.example`, `.env.staging.example`, `.env.production.example`) and in [docs/ENVIRONMENT.md](../../docs/ENVIRONMENT.md). `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` serve both Payload's customer link (#67) and this package on the server. The Medusa values come from `apps/medusa`:

- `MEDUSA_BACKEND_URL` is the same public server URL that `apps/medusa/.env` names `MEDUSA_BACKEND_URL`; locally `http://localhost:9000`. Medusa's default `STORE_CORS` already allows apps/web on `:3000` and Expo web on `:8081`.
- `MEDUSA_PUBLISHABLE_KEY` is one of the two keys `pnpm --filter medusa seed` creates and prints: "ATELIER Web storefront" for apps/web (`NEXT_PUBLIC_`), "ATELIER App" for apps/mobile (`EXPO_PUBLIC_`, AUDIT.md section 8). Each key scopes the catalog to its own sales channel.
- `MEDUSA_REGION_ID` is optional. Without it Medusa prices carts in the store's default region, which the seed sets to its United States region (USD).
- The adapter opens only Stripe payment sessions (`pp_stripe_stripe`), which exist once `STRIPE_API_KEY` is set in `apps/medusa/.env` (owner action O1). Without it, `startCheckout` fails with `invalid_input`. Medusa's system provider (`pp_system_default`) is for local tests only.

| Name | Where | Purpose |
| --- | --- | --- |
| `MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`, `MEDUSA_REGION_ID` | server | Medusa store API. The URL must be https, or http on a local host. The key must start `pk_`. |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MEDUSA_REGION_ID` | web client | The same values for the browser. A Medusa publishable key is not a secret. |
| `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `EXPO_PUBLIC_MEDUSA_REGION_ID` | native client | The same values for the app. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | web client | Stripe publishable key, `pk_test_...`. |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | native client | Stripe publishable key, `pk_test_...`. |
| `STRIPE_APPLE_MERCHANT_ID` | app build | Apple Pay merchant id for the config plugin, for example `merchant.com.example.atelier`. Empty turns Apple Pay off. |
| `STRIPE_SECRET_KEY` | Payload server | `sk_test_...` or `rk_test_...`. Server-only. Not Medusa's `STRIPE_API_KEY`, but from the same Stripe account (ADR 0015, "Two Stripe keys and two webhooks"). |
| `STRIPE_WEBHOOKS_SIGNING_SECRET` | Payload server | The signing secret of the `customer.*` endpoint, `/payload-api/auth/stripe/webhook`. Medusa's endpoint has its own, `STRIPE_WEBHOOK_SECRET`. |
| `STRIPE_CREATE_CUSTOMER_ON_SIGN_UP` | Payload server | `true` creates the Stripe customer at sign-up; default `false` creates it on `POST /payload-api/stripe/customer`. |
| `STRIPE_ALLOW_LIVE_MODE` | Payload server | Must be `true` before a live key is accepted. Default off. |
| `REVENUECAT_WEBHOOK_AUTH_HEADER`, `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_ALLOW_SANDBOX` | Payload server | The Studio+ webhook and subscriber read-back ([docs/billing/webhooks.md](../../docs/billing/webhooks.md), ADR 0016). |
| `REVENUECAT_PROJECT_ID`, `SENTRY_ORG`, `SENTRY_PROJECT`, `POSTHOG_PROJECT_ID`, `POSTHOG_REGION` | Payload server | Only build the admin Health widget's dashboard links. |

## White-glove delivery

A parcel order needs no slot. A white-glove order does: `apps/medusa` (M4, `docs/evidence/M4/DECISIONS.md` decisions 1 to 4) refuses to complete a cart whose shipping method is the white-glove option without a live slot hold, and offers that option only in its New York City zone. Checkout does this in order:

1. `startCheckout` with the white-glove option, which sets the address and the shipping method.
2. `getDeliverySlots(cartId)`. Outside the zone it answers `available: false` with a reason to show before payment. Inside it lists slots (a window on a date, with places left) and any hold the cart already has.
3. `holdDeliverySlot(cartId, slotId)` before the shopper confirms payment. The hold lasts `holdMinutes` (30 in the seed); holding another slot releases the first. Medusa confirms the hold when the order is created, so a lapsed hold fails `completeCheckout` with a message to choose a slot again.

The demo store has no white-glove option, so it answers `available: false`.

## Payment UI

`@acme/commerce/payment` exports `StripePayment`, the only checkout component in this package. On web it lazy-loads Stripe.js and renders the Payment Element; on native it opens PaymentSheet (`@stripe/stripe-react-native` 0.81.0, held at Expo SDK 58's pin, see `docs/DEPENDENCIES-HELD.md`). It takes the client secret of a payment session that Medusa created, and calls `onSubmitted` when Stripe accepted the attempt. It refuses a secret or restricted key, and a live publishable key unless told otherwise.

Apple Pay and Google Pay are set up by the config plugin in `apps/mobile/app.config.ts`. Google Pay runs in its test environment.

## Stripe customer flow

1. The user signs in (Better Auth).
2. Before the first checkout, the client calls `POST /payload-api/stripe/customer`. It answers the existing id, or creates one Stripe customer (one per user, by lock and idempotency key).
3. The client refreshes its session JWT; the new token carries `stripe_customer_id`. It exchanges that token for a Medusa token again (`createCommerceSession`), which copies the id into the Medusa customer's metadata.
4. Medusa's Stripe provider (`apps/medusa/src/modules/stripe`) returns that customer as the account holder instead of creating one. ADR 0015, "Duplicate Stripe customers", has the details.

### Better Auth client plugin

When PR #58 adds the Better Auth client, add `stripeClient({ subscription: false })` from `@better-auth/stripe/client` to its `plugins` array next to the other client plugins. It is not added here because the client does not exist on main.

## Tests

`pnpm --filter @acme/commerce test` runs one contract suite against both the demo store and the Medusa adapter (on a fake SDK), plus unit tests for money, env, errors, the key check and the poll.

`src/__tests__/medusa.live.test.ts` runs the adapter against a real, local `apps/medusa` with no Stripe key: catalog, channel scoping, cart, quote, an order completed on the system provider with the seed's Parcel option, and a white-glove order that Medusa refuses without a delivery-slot hold and completes with one. It skips unless `ATELIER_MEDUSA_TEST_URL` is set, and the `medusa` CI job runs it after booting Medusa. Locally, with Medusa's database migrated and seeded and `pnpm --filter medusa dev` running:

```sh
cd apps/medusa
pnpm exec medusa user -e live-test@atelier.test -p "$PASSWORD"   # once
cd ../../packages/commerce
ATELIER_MEDUSA_TEST_URL=http://localhost:9000 \
ATELIER_MEDUSA_TEST_ADMIN_EMAIL=live-test@atelier.test ATELIER_MEDUSA_TEST_ADMIN_PASSWORD="$PASSWORD" \
  node --test src/__tests__/medusa.live.test.ts
```

It refuses a non-local URL and a region that offers Stripe, and it creates one product, two orders and one slot booking each run.
