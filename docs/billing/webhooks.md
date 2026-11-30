# Webhooks

Every provider webhook this repo serves goes through one processor, `packages/payload/src/webhooks/processor.ts` ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md), decision 5):

1. **Verify** the signature or auth header. Nothing unverified is stored.
2. **Claim** the event in a transaction with an advisory lock on (provider, event id). A row already `processed` or `skipped` answers as a duplicate.
3. **Process** the handler in that same transaction, so its writes and the row's status commit together.
4. **On failure**, roll back, record `failed` with attempts + 1 and a scrubbed error in a second transaction, and answer 5xx so the provider retries.

Rows in `webhook-events` keep the provider, event id, type, environment, status, attempts, times, a scrubbed last error and a SHA-256 of the body. They never keep the body. Admin and ops can read them in the admin; nobody can edit or delete them through Payload.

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

## Reconcile

`reconcileWebhookEvents(payload, { provider, refetch })` retries rows that are `failed`, or stuck in `received` after a crash, by fetching each event again from the provider. No body was stored, so the provider's copy is the only source. Stripe keeps events for 30 days; an event it no longer has is counted as `gone`.

Nothing in this repo schedules it. Run it from a cron job you schedule (for example every 15 minutes).
