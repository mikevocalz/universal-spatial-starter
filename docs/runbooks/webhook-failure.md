# Runbook: webhook failure

Stripe calls ATELIER at two endpoints, each with its own signing secret ([ADR 0015](../adr/0015-commerce-and-stripe-boundary.md), "Two Stripe keys and two webhooks"):

| Events | Endpoint | Secret | Handler |
| --- | --- | --- | --- |
| Payments: `payment_intent.*`, `charge.*`, `refund.*` | `POST $MEDUSA_BACKEND_URL/hooks/payment/stripe_stripe` | `STRIPE_WEBHOOK_SECRET` on Medusa | Medusa's route queues the raw body; the worker verifies it with `stripe.webhooks.constructEvent` and updates the payment |
| Customers: `customer.*` | `POST <storefront origin>/payload-api/auth/stripe/webhook` | `STRIPE_WEBHOOKS_SIGNING_SECRET` on `apps/web` | Better Auth's Stripe plugin, through the shared processor in `packages/payload/src/webhooks/processor.ts` |

The Payload endpoint records every event in the `webhook-events` collection: `processed`, `skipped` (a duplicate, or a payment event sent to the wrong endpoint, counted as misrouted on the admin Overview) or `failed` with attempts and a scrubbed error. A duplicate is answered as one and changes nothing. Medusa's handler is built for Stripe's retries too (Prompt 3, law 4; the duplicate and replayed-event drills are in [the M7 test handoff](../evidence/M7/HANDOFF-TESTS.md)). The fix for a missed event is to resend it.

RevenueCat's webhook for Studio+ is `POST <storefront origin>/payload-api/webhooks/revenuecat`, checked against `REVENUECAT_WEBHOOK_AUTH_HEADER`. It records events in the same `webhook-events` collection, and each one triggers a read of the subscriber from RevenueCat with `REVENUECAT_SECRET_API_KEY` ([Webhooks](../billing/webhooks.md), [ADR 0016](../adr/0016-entitlements-and-billing-sync.md)). A failed row is retried by `pnpm --filter @acme/payload reconcile:entitlements`.

## Signs

- Orders stay in "awaiting payment" though Stripe shows the charge as succeeded.
- The Stripe dashboard (Developers → Webhooks → the endpoint) lists failed deliveries.
- Medusa logs a signature error from the payment webhook subscriber.
- The Payload admin Overview shows failed or misrouted webhook events, or a customer's Stripe customer id is missing after a `customer.*` event.
- Where Sentry is configured, a failed Payload webhook (Stripe customers or RevenueCat) appears under the `webhooks` domain with the provider, event type and event id ([hooks.ts](../../packages/payload/src/hooks.ts)).

## Check, in order

1. **Is each event type at the right endpoint?** Payment events go to the Medusa server's public origin (not the worker), customer events to the storefront's `/payload-api/auth/stripe/webhook`. A 404 means a wrong path; Medusa's provider id here is `stripe_stripe`. Misrouted events on the Payload Overview mean an endpoint is subscribed to the other side's events.
2. **Do the secrets match?** A signature failure means the secret on that service is not the secret of the endpoint Stripe is calling: `STRIPE_WEBHOOK_SECRET` for Medusa, `STRIPE_WEBHOOKS_SIGNING_SECRET` for the storefront. Each endpoint (test mode, live mode, every environment) has its own. Copy it from the endpoint's page, set it, then restart both Medusa processes or redeploy the storefront.
3. **Test mode or live mode?** Medusa accepts only test keys unless `STRIPE_LIVE_MODE=true`. A live endpoint pointing at a test-mode Medusa fails every event.
4. **Is the worker running?** Medusa's route accepts the event and queues it; the worker processes it. A 200 in Stripe with no state change means the worker is down. See [Product sync failure](payload-sync-failure.md), step 5.

## Fix

1. Fix the cause above and redeploy or restart.
2. Resend what failed: the endpoint's page in the Stripe dashboard → each failed event → Resend. Stripe also retries on its own for up to three days in live mode ([Stripe webhook retries](https://docs.stripe.com/webhooks#retries)), so recent events may arrive without you.
3. Check one affected order in Medusa Admin. For the customer endpoint, failed rows in `webhook-events` can also be retried with `reconcileWebhookEvents` (`packages/payload/src/webhooks/processor.ts`), which fetches each event again from Stripe; nothing schedules it yet.

Never mark an order paid by hand to work around a webhook. Resend the event, so Medusa records the payment through the same path every other order takes.

[Operations](../OPERATIONS.md)
