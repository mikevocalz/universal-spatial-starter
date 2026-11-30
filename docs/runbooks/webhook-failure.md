# Runbook: webhook failure

Stripe is the one provider that calls ATELIER today:

| Provider | Endpoint | Verified with | Handler |
| --- | --- | --- | --- |
| Stripe (payments for goods) | `POST $MEDUSA_BACKEND_URL/hooks/payment/stripe_stripe` | `STRIPE_WEBHOOK_SECRET` (the endpoint's `whsec_` value) | Medusa's route queues the raw body; the worker verifies the signature with `stripe.webhooks.constructEvent` and updates the payment |

The RevenueCat webhook for Studio+ is planned, not built ([RevenueCat setup](../billing/revenuecat.md), section 6). Until it lands, the app trusts the RevenueCat SDK's answer and there is no RevenueCat webhook to fail.

Stripe delivers the same event more than once by design and retries failures, so Medusa's handler has to accept a repeat (Prompt 3, law 4; the duplicate and replayed-event drills are in [the M7 test handoff](../evidence/M7/HANDOFF-TESTS.md)). The fix for a missed event is to resend it.

## Signs

- Orders stay in "awaiting payment" though Stripe shows the charge as succeeded.
- The Stripe dashboard (Developers → Webhooks → the endpoint) lists failed deliveries.
- Medusa logs a signature error from the payment webhook subscriber.

## Check, in order

1. **Is the endpoint reachable?** The URL in the Stripe dashboard must be the Medusa server's public origin, not the worker and not the storefront. A 404 means a wrong path or the provider id changed; Medusa's id for Stripe here is `stripe_stripe`.
2. **Do the secrets match?** A signature failure means `STRIPE_WEBHOOK_SECRET` on Medusa is not the secret of the endpoint Stripe is calling. Each endpoint (test mode, live mode, every environment) has its own. Copy it from the endpoint's page, set it on both Medusa processes, restart.
3. **Test mode or live mode?** Medusa accepts only test keys unless `STRIPE_LIVE_MODE=true`. A live endpoint pointing at a test-mode Medusa fails every event.
4. **Is the worker running?** Medusa's route accepts the event and queues it; the worker processes it. A 200 in Stripe with no state change means the worker is down. See [Product sync failure](payload-sync-failure.md), step 5.

## Fix

1. Fix the cause above and redeploy or restart.
2. Resend what failed: the endpoint's page in the Stripe dashboard → each failed event → Resend. Stripe also retries on its own for up to three days in live mode ([Stripe webhook retries](https://docs.stripe.com/webhooks#retries)), so recent events may arrive without you.
3. Check one affected order in Medusa Admin.

Never mark an order paid by hand to work around a webhook. Resend the event, so Medusa records the payment through the same path every other order takes.

[Operations](../OPERATIONS.md)
