# Webhooks

Every provider webhook this repo serves goes through one processor, `packages/payload/src/webhooks/processor.ts` ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md), decision 5):

1. **Verify** the signature or auth header. Nothing unverified is stored.
2. **Claim** the event in a transaction with an advisory lock on (provider, event id). A row already `processed` or `skipped` answers as a duplicate.
3. **Process** the handler in that same transaction, so its writes and the row's status commit together.
4. **On failure**, roll back, record `failed` with attempts + 1 and a scrubbed error in a second transaction, and answer 5xx so the provider retries. The failure also goes to Sentry under the `webhooks` domain, with the provider, event type and event id as context and a scrubbed message (`sentryOnError` in `packages/payload/src/hooks.ts`), for both endpoints. That is a no-op where the server has no Sentry DSN, and in the admin and the scripts, which do not start Sentry.

Rows in `webhook-events` keep the provider, event id, type, environment, status, attempts, times, a scrubbed last error and a SHA-256 of the body. RevenueCat rows also keep the users the event names (`subject`) and the analytics event to send once it is processed (`serverEvent`: registry properties and a user id). They never keep the body, a price, an email or a product id. Admin and ops can read them in the admin; nobody can edit or delete them through Payload.

## Stripe (customers only)

| | |
| --- | --- |
| URL | `https://<host>/payload-api/auth/stripe/webhook` |
| Served by | the Better Auth Stripe plugin (`@better-auth/stripe` 1.7.29), verified with `stripe.webhooks.constructEventAsync` |
| Secret | `STRIPE_WEBHOOKS_SIGNING_SECRET` (`whsec_...`) |
| Subscribe to | `customer.created`, `customer.updated`, `customer.deleted` |
| Acts on | `customer.deleted`: unlinks the user's `stripeCustomerId` and writes an audit row. Every other event is recorded as `skipped`. |

Do **not** subscribe this endpoint to `payment_intent.*`, `charge.*`, `refund.*` or `checkout.session.*`. Those belong to Medusa's own endpoint, `/hooks/payment/stripe_stripe`, with its own signing secret. A Medusa-owned event that arrives here is skipped and counted as misrouted on the admin Overview.

An event whose `livemode` differs from the configured key's mode is skipped, so test and live never mix.

### Setting it up (test mode)

1. In the Stripe dashboard, in test mode, add a webhook endpoint with the URL above and the three `customer.*` events.
2. Copy its signing secret into `STRIPE_WEBHOOKS_SIGNING_SECRET`, and a test secret key (`sk_test_...`) or restricted key into `STRIPE_SECRET_KEY`.
3. Locally, `stripe listen --forward-to localhost:3000/payload-api/auth/stripe/webhook --events customer.created,customer.updated,customer.deleted` prints a secret to use instead.

## RevenueCat (Studio+)

The Studio+ price lives in App Store Connect, Google Play and RevenueCat Web Billing, not in this repo. The paywall reads it from the RevenueCat offering (`priceString`), and neither a webhook nor `membership-plans` stores it ([ADR 0016](../adr/0016-entitlements-and-billing-sync.md), decision 3).

| | |
| --- | --- |
| URL | `https://<host>/payload-api/webhooks/revenuecat` |
| Auth | the `Authorization` header must equal `REVENUECAT_WEBHOOK_AUTH_HEADER` exactly (at least 32 characters; compared in constant time) |
| Reads back with | `REVENUECAT_SECRET_API_KEY` (a v1 secret key, `sk_...`), `GET https://api.revenuecat.com/v1/subscribers/{user id}` |
| Sandbox | `REVENUECAT_ALLOW_SANDBOX=true` or `false`; unset, sandbox counts everywhere except `NODE_ENV=production` |
| Answers | 200 `processed`, `skipped` or `duplicate`; 400 bad body; 401 bad header; 413 over 256 KB; 503 not configured or failed (RevenueCat retries) |

Every event type is accepted. The body only says which users changed: the server reads each one's subscriber back from RevenueCat and writes `subscription-projections`, `entitlements` and `audit-logs` in one transaction with the `webhook-events` row ([ADR 0016](../adr/0016-entitlements-and-billing-sync.md)). A `TRANSFER` syncs both sides. RevenueCat documents `environment` as only sometimes present on a `TRANSFER` ([transfer fields](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields#transfer-fields)): such an event is accepted, its row says `unknown`, and both sides sync, with each environment read from the subscriber. Any other event without `environment` answers 400. A sandbox event on a server that does not allow sandbox is recorded as `skipped`; an `unknown` one is not. Server events (`subscription_activated`, `subscription_renewed`, `subscription_cancelled`, `subscription_expired`, `subscription_restored`, in the analytics registry's shape; a refund is `subscription_cancelled` with reason `refund`) go to the injected `onServerEvent` hook after commit, with the RevenueCat event id as `eventId`, from whichever run processed the event: the webhook, or reconcile for a row that failed. Each event is sent at most once. Nothing wires that hook to PostHog yet; it needs a consent decision from the owner ([deploy checklist](../release/DEPLOY-CHECKLIST.md#server-events-to-posthog-owner-decision)).

### Setting it up (sandbox)

1. In RevenueCat, under Integrations, Webhooks, add the URL above and set the Authorization header to a long random value, for example `openssl rand -hex 32`. Put the same value in `REVENUECAT_WEBHOOK_AUTH_HEADER`.
2. Create a v1 secret API key and put it in `REVENUECAT_SECRET_API_KEY`. It stays on the server.
3. Make the app log in to RevenueCat with the Better Auth user id.
4. Send RevenueCat's test event; it is recorded as `skipped`.

## Reconcile

`reconcileWebhookEvents(payload, { provider, refetch })` retries rows that are `failed`, or stuck in `received` after a crash, by fetching each event again from the provider. No body was stored, so the provider's copy is the only source. Stripe keeps events for 30 days; an event it no longer has is counted as `gone`.

For RevenueCat, `pnpm --filter @acme/payload reconcile:entitlements` runs it with the users stored in each row's `subject` (RevenueCat has no event lookup), sends the row's `serverEvent` for a row it processes, skips only rows that say `sandbox` where sandbox is not allowed, then re-syncs users whose paid period has passed or who have not been synced for 24 hours, in production and, only where sandbox is allowed, in sandbox. It prints counts only and exits 1 if anything failed.

Nothing in this repo schedules either. Run them from a cron job you schedule, for example every 15 minutes:

```
*/15 * * * * cd /srv/atelier && pnpm --filter @acme/payload reconcile:entitlements
```

## Stripe verification boundaries

The Medusa Stripe webhook suite verifies registration, test signatures and
action mapping without a Stripe account. The
[Stripe Tax SDK loopback suite](../../apps/medusa/src/__tests__/stripe-tax-transport.unit.spec.ts)
verifies the installed SDK's request and cursor encoding, multi-page rate
projection, and closed failure on incomplete or repeated pages. The local
system-provider checkout tests are evidence for cart and inventory behavior,
not Stripe acceptance.

Still verify separately in one enrolled Stripe sandbox: guest and signed-in
checkout, the existing customer link for signed-in shoppers, authorization,
capture, partial/full refund, cancellation and inventory effects. Verify Stripe
Tax itself with a test account that has Tax configured. The local tax fallback
is not a Tax verification. See the [test-mode guide](../release/TEST-MODE.md).
