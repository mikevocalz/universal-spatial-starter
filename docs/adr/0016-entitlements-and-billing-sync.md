# 16. Entitlements and billing sync

Date: 2026-11-29

## Status

Accepted. Builds on [ADR 0015](0015-commerce-and-stripe-boundary.md). The owner's decision: Studio+ is $79.99 a year, annual only, sold through RevenueCat, and RevenueCat is the only Studio+ purchase path, on web too. The HTTP shape is the shared contract with the client workstream (PR 3, ADR 0014), which lives in [`packages/entitlements/src/contract.ts`](../../packages/entitlements/src/contract.ts).

## Context

Studio+ is bought in the App Store, Google Play or RevenueCat Web Billing, and RevenueCat holds the result. Premium server APIs, such as a second room project or an export, need an answer they can trust without asking the client. The client's RevenueCat SDK state is only a hint: a jailbroken client can say anything.

RevenueCat's webhook (read 2026-11-29) posts `{ api_version, event }` with an `Authorization` header set in the dashboard and no signature. It retries a delivery that does not get a 2xx, and it can deliver events late, twice, or out of order. Its event types are `TEST`, `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION`, `UNCANCELLATION`, `NON_RENEWING_PURCHASE`, `SUBSCRIPTION_PAUSED`, `EXPIRATION`, `BILLING_ISSUE`, `PRODUCT_CHANGE`, `TRANSFER`, `SUBSCRIPTION_EXTENDED`, `TEMPORARY_ENTITLEMENT_GRANT`, `REFUND_REVERSED`, `INVOICE_ISSUANCE` and `VIRTUAL_CURRENCY_TRANSACTION`. A refund arrives as `CANCELLATION` with `cancel_reason: CUSTOMER_SUPPORT`. Events carry `environment: SANDBOX | PRODUCTION`, except that on `TRANSFER` it is documented as only sometimes present ([transfer fields](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields#transfer-fields)). The REST API's `GET /v1/subscribers/{app_user_id}`, called with a secret key, answers the subscriber's current entitlements and subscriptions.

## Decision

1. **RevenueCat is the source of truth; the webhook is a trigger.** For every event, the server reads each named user's subscriber back over the REST API with `REVENUECAT_SECRET_API_KEY`, and writes what that answer says. The event body never sets a state, so order does not matter: a late event writes RevenueCat's current answer. The projection's `lastRcEventId` and `lastRcEventAt` move only forward.
2. **App user id = Better Auth user id.** The client logs in to RevenueCat with the user id as a decimal string. Anonymous ids (`$RCAnonymousID:...`) and ids with no user here are recorded as `skipped`.
3. **Collections** (all in Payload, written by server code through the Local API):
   - `membership-plans`: plan configuration, seeded with ATELIER STUDIO+ (`studio_plus`, offering `studio_plus_default`, package `$rc_annual`, Apple `atelier_studio_plus_annual`, Google `atelier_studio_plus`, annual). It holds identifiers, the billing period and feature copy, and no price. Public to read, admin to change.
   - **Where the price lives.** The $79.99 a year is set on the products in App Store Connect, Google Play and RevenueCat Web Billing, and nowhere in this repo. The paywall reads it from the RevenueCat offering (the package's `priceString`, PR 3), so each store shows its own localized price and a price change needs no deploy. Payload stores no price, as main's "keeps price and stock out of Payload" test requires.
   - `subscription-projections`: one row per user, entitlement and environment. Holds state, store, product, period end, grace end, will-renew, billing-issue time, the last event id and time, and when it was synced.
   - `entitlements`: one row per user and entitlement, holding active, expires at and source. This is the effective answer that `requireEntitlement` reads.
   - `room-projects`: Free users may own 1 and Studio+ users any number. The cap is enforced in `beforeChange` under a per-owner advisory lock.
   - `analytics-consent`: off by default, owned by the user.
   - Owners read their own billing rows. Admin and ops read all of them. Only the sync and admins write them.
4. **The webhook**, `POST /payload-api/webhooks/revenuecat`:
   - It compares the `Authorization` header with `REVENUECAT_WEBHOOK_AUTH_HEADER` in constant time, over SHA-256 digests, before reading the body.
   - It runs through the shared processor from ADR 0015: an advisory lock on (provider, event id), then insert-or-skip into `webhook-events`. The projection, the entitlements and the audit rows are written in one transaction with that row.
   - A delivery that was already processed answers at once, without a refetch.
   - Per-user locks are taken in ascending id order, and each user's REST read happens after that user's lock is taken, with a 5-second limit. Reads and writes for one user therefore run in the same order, and the last write always carries RevenueCat's latest answer. A read made before the lock could start first, finish last and put back an older state (for example, undo a refund). The cost is a database transaction held open across that read.
   - The reconcile run reads under the same lock.
   - Any failure answers 503 and is recorded with a scrubbed error, so RevenueCat retries.
5. **Sandbox and production never mix.** Projections are kept per environment, and a sandbox purchase never writes a production row. A server ignores sandbox events and sandbox rows unless sandbox is allowed. `REVENUECAT_ALLOW_SANDBOX` decides when it is set. When it is unset, sandbox is allowed everywhere except under `NODE_ENV=production`. An ignored event is recorded as `skipped` and answered 200. A `TRANSFER` with no `environment` is accepted and its `webhook-events` row says `unknown`, never a guessed environment. It is never ignored as sandbox, by the webhook or by reconcile: the sync reads each environment from the subscriber and drops sandbox data where it is not allowed, so access does not depend on what the event says. Any other event without `environment` answers 400.
6. **States** follow the contract: `active`, `grace_period`, `billing_issue`, `cancelled_active_until`, `expired`, `none`. The first four are active. A refund (`refunded_at`) is `expired` at once. No expiry means a lifetime or promotional grant. A row whose period and grace have both passed reads as `expired`, even before RevenueCat's `EXPIRATION` arrives. When a user has several purchases in one environment, or rows in both environments, the one that counts is active before inactive, then the one whose access ends later: the later of its paid period and its grace period, so a subscription in billing grace through next week beats a cancelled one paid through tomorrow. A lifetime grant beats any dated one. `deriveProjection` and `effective` rank with the same rule, and the `entitlements` row's `expiresAt` is that same end.
7. **Transfers and account switching.** A `TRANSFER` names both sides, and both are synced from RevenueCat's answer, so the sender loses and the receiver gains in one transaction.
8. **Server events** go through the injected `onServerEvent(event)` hook (`packages/payload/src/hooks.ts`), only after the transaction commits. Each event is one of the analytics registry's server-only events (`packages/analytics/src/core/events.ts`, [ADR 0019](0019-posthog-analytics.md)), with its properties already in the registry's shape. It carries the user id as `distinctId`, the RevenueCat event id as `eventId` and the event time as `timestamp`, so a wiring can pass it straight to `@acme/analytics/server` with the user's `analytics-consent`. Nothing wires `onServerEvent` yet, so no event reaches PostHog today (an owner decision on consent, [deploy checklist](../release/DEPLOY-CHECKLIST.md#server-events-to-posthog-owner-decision)). The same file's `onError` defaults to Sentry through `@acme/observability` (`sentryOnError`), and both webhook endpoints use it. The mapping:

   | RevenueCat event | Server event |
   | --- | --- |
   | `INITIAL_PURCHASE`, `NON_RENEWING_PURCHASE` | `subscription_activated` |
   | `RENEWAL` | `subscription_renewed` |
   | `CANCELLATION` | `subscription_cancelled`; with `CUSTOMER_SUPPORT` (a refund) its `reason` is `refund` |
   | `EXPIRATION` | `subscription_expired` |
   | `UNCANCELLATION`, `TRANSFER` | `subscription_restored` |

   Properties are `plan_id` (the entitlement, `studio_plus`), `store` (`app_store`, `play_store`, or `web` for RevenueCat Web Billing and Stripe), `provider` (`revenuecat`), `period` on activation and renewal, and `reason` on cancellation and expiry, from RevenueCat's `cancel_reason` or `expiration_reason`. They never hold a price, an email or a store product id. A store the registry has no name for (promotional grants, Amazon, the Test Store) sends no event. A refund is not `purchase_refunded`: that event is for physical orders, from Medusa (ADR 0015), and Studio+ and physical commerce never share an event.

   The event is worked out when the delivery arrives and kept on its `webhook-events` row as `serverEvent` (`{ name, properties, distinctId }`, or null), with nothing but those registry properties and the user id. Whichever run processes the event sends it after its commit: the webhook, or reconcile for a row that failed. Only one run can process an event id (the advisory lock and the row's status decide), and a duplicate sends nothing, so each event is sent at most once. It is sent only if the primary user's sync wrote something.
9. **The read API.** `GET /payload-api/entitlements/me` answers exactly the contract, from projections only. `requireEntitlement(req, 'studio_plus')` answers `null`, a 401 or a 403 `{ error: 'entitlement_required', entitlement }`. Feature flags are never an input. The room-project export stub uses it and answers 501 for an entitled owner.
10. **Reconcile.** `pnpm --filter @acme/payload reconcile:entitlements` does two things:
    - it retries failed or stuck RevenueCat rows, using the users in the row's `subject` because RevenueCat has no event lookup, and sends the row's `serverEvent` when it processes one;
    - it re-syncs users whose period has passed or who have not been synced in 24 hours, looking only at the environments it writes (production, and sandbox only where sandbox is allowed). Sandbox rows left from before sandbox was turned off are never re-synced, so they would otherwise stay oldest and fill every batch ahead of production users.

    The developer schedules it; nothing here does.

## Alternatives considered

- **Trust the webhook body.** Faster, with no REST call, but out-of-order and duplicate deliveries would need per-field ordering rules, and a replayed body could set any state. Rejected.
- **Ask RevenueCat on every premium request.** Always fresh, but each request would wait on a third party and go down with it. Rejected. The stored projection plus reconcile is fresh enough.
- **Stripe Billing for web Studio+.** It would be a second subscription system beside RevenueCat. Rejected by the owner's decision. ADR 0015 keeps Stripe subscriptions off.
- **One projection row per user, ignoring environment.** Simpler, but a TestFlight purchase could unlock production. Rejected.

## Consequences

- RevenueCat needs a webhook pointing at `/payload-api/webhooks/revenuecat` with a long random `Authorization` value, plus a v1 secret API key. The client must log in with the user id.
- Because the client sets the RevenueCat app user id, a client could buy under another user's id. That gives the other user Studio+ at the buyer's cost and reveals nothing. If it matters, switch to an opaque per-user RevenueCat id stored on the user.
- An admin edit to a projection or entitlement is overwritten by the next sync.
- The webhook and reconcile are verified here against a fake RevenueCat REST API and local Postgres. They are NOT VERIFIED against a RevenueCat project.
