# 15. Commerce and Stripe boundary

Date: 2026-11-29

## Status

Accepted. This ADR records the owner's decisions for the commerce workstream (PR 4 of 6): Medusa (`apps/medusa`, [ADR 0012](0012-medusa-backend.md)) owns products, prices, carts, orders, shipping and tax, and trusts Better Auth sessions verified against `/payload-api/auth/jwks`. That verification is M2, merged as [#67](https://github.com/mikevocalz/universal-spatial-starter/pull/67). Payload adds no ecommerce plugin and no cart, order or variant collection; its `products` collection (W5) holds content only, with no price, variant or stock field. Studio+ is $79.99 a year, annual only, and is sold only through RevenueCat. This ADR supersedes the tax and shipping parts of [ADR 0008](0008-tax-and-shipping.md); see the note dated 2026-11-29 there.

## Context

Three systems touch money, and each could own a Stripe object:

- **Better Auth on Payload** ([ADR 0010](0010-payload-and-auth-versions.md)) owns identity: users, sessions, passkeys and the JWKS that other services use to verify a session.
- **Medusa 2.23.1**, the workspace app `apps/medusa` ([ADR 0012](0012-medusa-backend.md)) with its own database, owns physical commerce: catalog, prices, carts, orders, fulfilment, returns, shipping options and tax. `medusa-config.ts` registers Medusa's stock Stripe provider (`@medusajs/medusa/payment-stripe`, id `stripe`, so provider id `pp_stripe_stripe`) only when `STRIPE_API_KEY` is set. That provider creates PaymentIntents, authorises them at checkout (`capture: false`) and serves its own Stripe webhook at `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe`. On a local database the seed also puts Medusa's system provider (`pp_system_default`) on the region; it takes no money and is refused outside local development (ADR 0012 decision 6).
- **RevenueCat** owns the Studio+ subscription (decision above; built in PR 5, ADR 0016).

What the installed code does (read 2026-11-29):

- `@better-auth/stripe` 1.7.29 adds `user.stripeCustomerId` and a webhook endpoint, `POST /stripe/webhook`, under Better Auth's base path, which here is `/payload-api/auth`. It verifies with `stripe.webhooks.constructEventAsync` and the signing secret. With `subscription: { enabled: false }`, that webhook is the only endpoint it adds and no subscription table exists. With `createCustomerOnSignUp: true`, it creates a Stripe customer in its sign-up hook, or links an existing one by email when the email is verified.
- Medusa's Stripe provider creates its own Stripe customer. `createPaymentSessionsWorkflow` (`@medusajs/core-flows` 2.23.1, `dist/payment-collection/workflows/create-payment-session.js`) calls the provider's `createAccountHolder` when the cart has a `customer_id` and that Medusa customer has no account holder for the provider yet. The stock `createAccountHolder` (`@medusajs/payment-stripe` 2.23.1, `dist/core/stripe-base.js`) then calls `stripe.customers.create` with the Medusa customer's email and name, and every later PaymentIntent for that customer carries the new id. A guest cart has no `customer_id` and makes no Stripe customer.
- Main already has a Payload `bags` collection with a merge endpoint (`packages/payload/src/collections/Bags.ts`), from the W4 storefront work, and ADR 0008 put shipping methods in a Payload collection and tax in a Payload hook.

Without a boundary, one shopper could get two Stripe customers, Stripe events could reach the wrong endpoint, and two systems would each hold a cart.

## Decision

1. **Stripe customers: Better Auth creates or links, Medusa reuses.** The Better Auth Stripe plugin owns the one Stripe customer per user and stores it in `users.stripeCustomerId`. Creation happens either in the plugin's sign-up hook (`STRIPE_CREATE_CUSTOMER_ON_SIGN_UP=true`) or lazily through `POST /payload-api/stripe/customer`, which an authenticated client calls before its first checkout. That endpoint takes an advisory lock per user and passes Stripe the idempotency key `atelier-user-<id>-<updatedAt>`, so concurrent calls and retries make one customer. The id goes into the session JWT as the claim `stripe_customer_id` (`packages/payload/src/auth/options.ts`). [#67](https://github.com/mikevocalz/universal-spatial-starter/pull/67) (M2) ties a Medusa customer to a Better Auth user ("Sessions and M2" below), and its session exchange now also copies the verified `stripe_customer_id` into that customer's metadata. Medusa's Stripe provider is subclassed in `apps/medusa` so that `createAccountHolder` returns that id instead of creating a customer ("Duplicate Stripe customers" below, closed). Medusa never writes `stripeCustomerId`, and no Payload REST write can change it (field access denies create and update).
2. **PaymentIntents and the payment webhook: Medusa.** For physical orders, Medusa creates, updates and captures PaymentIntents, owns refunds through its returns flow, and owns every payment event (`payment_intent.*`, `charge.*`, `refund.*`, `checkout.session.*`) at its own endpoint with its own signing secret. Its stock handler acts on `payment_intent.*` only (`stripe-base.js`, `getWebhookActionAndData`), so its Stripe endpoint needs no other event. This repo creates no PaymentIntent, never computes a price, total, tax or shipping amount, and never marks an order paid.
3. **What this repo's Stripe code owns:**
   - the client confirmation step only: the Payment Element on web (lazy-loaded) and PaymentSheet on native, both handed the client secret of a session Medusa created (`packages/commerce/payment`);
   - Apple Pay and Google Pay setup through the `@stripe/stripe-react-native` config plugin, with placeholder values;
   - the customer link above, and the `customer.deleted` event, which unlinks the user (`packages/payload/src/stripe`);
   - the webhook at `/payload-api/auth/stripe/webhook`, signed with `STRIPE_WEBHOOKS_SIGNING_SECRET`, subscribed only to `customer.*` events.
4. **The storefront speaks one provider-neutral interface,** `@acme/commerce`. Its Medusa adapter uses `@medusajs/js-sdk`, is configured by `MEDUSA_BACKEND_URL` (the same public server URL `apps/medusa` reads under that name), `MEDUSA_PUBLISHABLE_KEY` (the seed's "ATELIER Web storefront" key on web, its "ATELIER App" key in the app, each scoped to its sales channel) and optionally `MEDUSA_REGION_ID` (the seed's United States region, also the store's default), and reports `unconfigured` when the first two are absent, in which case an in-memory demo store answers and says so. Requests carry variant ids and quantities, never a price. After the client confirms payment, the confirmation screen polls the order until Medusa reports a settled state.
5. **Webhook processing, for every provider:** verify the signature or auth header, then claim the event in a transaction with an advisory lock on (provider, event id) and insert or skip its `webhook-events` row, then run the handler in that same transaction, then on failure roll back and record `failed` with attempts and a scrubbed error in a second transaction, and answer 5xx so the provider retries. A row keeps a SHA-256 of the body, never the body. `reconcileWebhookEvents` retries failed rows by fetching each event again from the provider. The developer schedules it; nothing here does.
6. **Audit and visibility.** `webhook-events` and `audit-logs` are written only by server code (`overrideAccess`). Admin and ops can read them; designers and customers cannot; no one can edit or delete them through Payload. The admin Overview and Health widgets show only real rows and configured providers. A provider with no configuration says "not configured". Dashboard links are built from env values (`REVENUECAT_PROJECT_ID`, `SENTRY_ORG`, `SENTRY_PROJECT`, `POSTHOG_PROJECT_ID`, `POSTHOG_REGION`, `MEDUSA_BACKEND_URL`), with no ids in code.
7. **Subscriptions are not Stripe's here.** The plugin runs with `subscription: { enabled: false }`, and nothing in this repo can create a Stripe subscription, Studio+ included. The client plugin `stripeClient({ subscription: false })` belongs in the Better Auth client next to the other client plugins once PR #58 adds that client; it is not on main yet.
8. **Test mode by default.** A `sk_live_` or `rk_live_` key is refused unless `STRIPE_ALLOW_LIVE_MODE=true`; a publishable key that starts `sk_` or `rk_` is refused on the client; a `pk_live_` key is refused unless the caller allows live mode. A half-set Stripe environment is `invalid` and the app starts with Stripe off.

## Two Stripe keys and two webhooks

Medusa and Payload each hold their own Stripe secret key and their own webhook endpoint. Neither reads the other's variables.

| | Medusa (`apps/medusa`) | Payload and Better Auth (`packages/payload`) |
| --- | --- | --- |
| Secret key | `STRIPE_API_KEY` (`apps/medusa/src/env.ts`, `stripeOptions`) | `STRIPE_SECRET_KEY` (`packages/payload/src/env.ts`) |
| Live mode allowed by | `STRIPE_LIVE_MODE=true` | `STRIPE_ALLOW_LIVE_MODE=true` |
| What it does with the key | PaymentIntents for orders, and today its own Stripe customers | The one Stripe customer per user, and `customer.deleted` |
| Webhook endpoint | `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe` | `{Payload origin}/payload-api/auth/stripe/webhook` |
| Signing secret | `STRIPE_WEBHOOK_SECRET` | `STRIPE_WEBHOOKS_SIGNING_SECRET` |
| Events to subscribe | `payment_intent.*` | `customer.*` |
| Owner action | O1 and O2 in [DECISIONS.md](../evidence/P3-0/DECISIONS.md) | Set the two variables in Payload's deployment |

Both keys must belong to the same Stripe account and the same mode. Decision 1 hands Medusa a customer id that Payload's key created, and a PaymentIntent made with a key from another account cannot use it. Medusa's key may be a restricted key (`rk_` prefix) with PaymentIntents and Customers write access.

## Collisions and how each is resolved

- **The Payload `bags` collection and its merge endpoint.** A cart now lives in Medusa. `bags` stays only until the storefront moves to `@acme/commerce`; then it is removed with a migration, and its merge endpoint is replaced by Medusa's cart transfer for a customer who signs in. Until then the two must not both be shown as the bag.
- **ADR 0008's Payload shipping methods and Stripe Tax hook.** Superseded. Shipping options and tax are configured in Medusa: its fulfilment module, and its tax module, which runs `tp_system` in M0 and a custom Stripe Tax provider from M4, since Medusa ships none (DECISIONS.md decision 6). No Payload shipping-methods collection is built.
- **Duplicate Stripe customers. Closed.** [#67](https://github.com/mikevocalz/universal-spatial-starter/pull/67) signs every shopper in to Medusa as a Medusa customer, and the stock provider's `createAccountHolder` would have made each one a second Stripe customer at their first payment session. Three pieces close it:
  1. **The exchange copies the claim.** [`apps/medusa/src/identity/session.ts`](../../apps/medusa/src/identity/session.ts) reads `stripe_customer_id` from the token that `auth.authenticate` has just verified, keeps it only if it is shaped like a Stripe customer id (`cus_...`), and writes it into the Medusa customer's metadata beside `better_auth_user_id` (`identityMetadata`). No request field sets it. When the token stops naming one (Better Auth's `customer.deleted` webhook cleared it), the next exchange unsets it.
  2. **The guard covers the key.** `protectIdentityMetadata` in [`apps/medusa/src/api/identity-guards.ts`](../../apps/medusa/src/api/identity-guards.ts) refuses both `better_auth_user_id` and `stripe_customer_id` on `POST /store/customers/me`, so a shopper cannot point their payments at someone else's Stripe customer.
  3. **The provider reuses it.** [`apps/medusa/src/modules/stripe/service.ts`](../../apps/medusa/src/modules/stripe/service.ts) extends the stock `StripeProviderService`. `createAccountHolder` keeps an existing account holder as the stock one does; otherwise, when the customer's metadata names a Stripe customer that Stripe still has, it returns that customer and creates none. With none, or when Stripe answers it is deleted or missing, it falls back to the stock create. `deleteAccountHolder` never deletes a customer it reused, because Medusa calls it on compensation and when a customer's holders go, and Better Auth's customer outlives both. [`medusa-config.ts`](../../apps/medusa/medusa-config.ts) registers it in place of the stock provider under the same id, so it is still `pp_stripe_stripe`, still only when `STRIPE_API_KEY` is set, and `src/env.ts` still refuses a live key without `STRIPE_LIVE_MODE=true`.

  Unit tests, with a mocked Stripe client: [`stripe-account-holder.unit.spec.ts`](../../apps/medusa/src/__tests__/stripe-account-holder.unit.spec.ts), [`identity-stripe-customer.unit.spec.ts`](../../apps/medusa/src/__tests__/identity-stripe-customer.unit.spec.ts) and [`identity-guards.unit.spec.ts`](../../apps/medusa/src/__tests__/identity-guards.unit.spec.ts). The reuse against a real Stripe test account stays NOT VERIFIED until O1. A shopper whose token was minted before their Stripe customer existed gets the reuse after their next refresh and exchange (below); an account holder made before this change keeps its own customer.
- **Two Stripe webhook endpoints.** Each gets its own Stripe webhook endpoint and signing secret, split by event type: `customer.*` to `/payload-api/auth/stripe/webhook`, and payment events to Medusa's `/hooks/payment/stripe_stripe`. A Medusa-owned event that reaches this repo is skipped, recorded, and counted on the Overview as misrouted.
- **The JWT claim and timing.** A session token minted before the customer exists has no `stripe_customer_id`; the client refreshes its token after `POST /payload-api/stripe/customer`. That refresh also means a new Medusa exchange, which is what writes the id into the Medusa customer's metadata; a payment session started before it gets the stock behaviour.

## Sessions and M2 (#67)

[#67](https://github.com/mikevocalz/universal-spatial-starter/pull/67) (`feat/m2-one-identity`, merged) builds one sign-in across Better Auth, Payload and Medusa. This repo's commerce code does not duplicate any of it:

- **JWKS verification.** A Medusa auth provider (`apps/medusa/src/modules/better-auth`) verifies the Better Auth JWT against `BETTER_AUTH_JWKS_URL`, EdDSA only, checking `iss` and `aud`. `authMethodsPerActor` limits customers to that provider and staff to `emailpass`.
- **The session exchange.** `POST /store/identity/session` exchanges the Better Auth JWT for a Medusa customer token that expires with it, creating the Medusa customer on first sign-in. `createCommerceSession` in `packages/auth` holds that token in memory and renews it. `@acme/commerce`'s `getAuthToken` should return that Medusa token, never the Better Auth JWT.
- **Payload's record of the link.** `users.medusaCustomerId` is written only by `POST /payload-api/users/medusa-link`, after Medusa confirms the token is the caller's.
- **The bag.** `POST /store/identity/cart` moves the guest cart to the customer, which is the Medusa cart transfer the `bags` row above waits for.

#67 and this branch touched the same places, and each was resolved by keeping both sides:

- **One JWT plugin.** Neither side adds a second one. Both edit `definePayload` in `packages/payload/src/auth/options.ts`: #67 adds `name` and `email_verified`, and this branch adds `stripe_customer_id`. The merged payload is `{ email, email_verified, name, role, stripe_customer_id? }`. #67's verifier ignores claims it does not read.
- **One Stripe customer creator in Payload.** #67 adds no Stripe code. Only the Better Auth Stripe plugin and `POST /payload-api/stripe/customer` create Stripe customers on the identity side; in Medusa, the subclass above creates one only when the token named none.
- **Two `users` fields.** #67's `medusaCustomerId` and this branch's `stripeCustomerId` are both unique, read-only text fields at the end of `Users.fields`. Both are kept.
- **Migrations.** #67's `20261129_221608_medusa_customer_link` runs first; this branch's migration was regenerated on top of its snapshot as `20261129_230636_commerce_stripe`.
- **Environment.** #67 adds `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` to the root `.env.example` for Payload's link endpoint. These are the same names, with the same meaning, that `@acme/commerce` reads on the server, so one value serves both.
- **Storefront seed prices** in `packages/app/storefront/quote.ts` are display data for the demo and must not reach Medusa.
- **Payload `products` (W5, #62) and Medusa's catalog.** Each owns different facts of the same product, so neither duplicates the other. Payload holds the words, photographs, materials, 3D model and page blocks; Medusa holds the price, variants, stock and the product itself. They join on `handle`: Payload's `products.handle` is the Medusa product handle, the same key `@acme/commerce` reads with `getProduct(handle)`. A product page is meant to read its content from Payload and its price and stock from `@acme/commerce`, never a price from Payload. W5's product page does not read Medusa yet (ATELIER Prompt 3, M5): it shows no price, and its ordering panel sends the customer to a designer. `products.medusaId` is written only by the Medusa sync (admin field access); this PR writes neither field. The commerce code adds no collection, field or endpoint that overlaps W5: its collections are `webhook-events` and `audit-logs`, and its one endpoint is `/stripe/customer`.

## Alternatives considered

- **Payload's ecommerce plugin with its Stripe adapter.** One system for content and commerce, but the owner chose Medusa for orders, shipping and tax, and running both would make two carts and two PaymentIntent owners. Rejected.
- **Medusa owns the Stripe customer, Better Auth stores nothing.** Simpler here, but the customer would exist only after a first checkout, and identity-level Stripe data (customer deletion, a future billing portal) would have no owner in the identity system. Rejected.
- **One Stripe webhook endpoint that fans out.** One secret to manage, but this repo would have to proxy payment events it does not own and would become a single point of failure for orders. Rejected.
- **Storing raw webhook bodies for replay.** Easier debugging, but bodies hold customer emails and addresses. Rejected in favour of a hash and a refetch from the provider.

## Consequences

- `apps/medusa` still needs: the Stripe Tax provider (M4; M0 runs `tp_system`); shipping options for the contiguous US (M0 seeds one free "Parcel" option); and its Stripe key and webhook secret (owner actions O1 and O2).
- Stripe needs two webhook endpoints in test mode, each with its own secret. Neither is created by this repo.
- `STRIPE_SECRET_KEY` is server-only and `packages/payload/src/env.ts` refuses it under a public name.
- PASS: `@acme/commerce`'s Medusa adapter against a booted `apps/medusa` with no Stripe key: catalog in minor units, sales-channel scoping by publishable key, cart, line changes, an out-of-stock refusal, the server quote with shipping and tax, and a completed order read back as `paid` on the system provider (`packages/commerce/src/__tests__/medusa.live.test.ts`, run by the `medusa` CI job). The Stripe session itself stays NOT VERIFIED until O1.
- Admin widgets, the Payment Element and PaymentSheet are compiled and unit-tested here but NOT VERIFIED in a browser or on a device. The widgets are registered in apps/admin-vite's import map (W4c), but no one has opened them there yet, and no Stripe test account is used.
