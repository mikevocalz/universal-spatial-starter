# 21. Order messaging: an in-repo outbox and providers, not Medusa's Notification Module

Date: 2026-12-04

## Status

Accepted.

## Context

Customers get order updates (accepted, ready for pickup, on its way, delivered) by SMS through Twilio, email through Resend and push through Expo. Issued tickets go out by email. SMS needs a recorded opt-in, no STOP since, and a verified number. A retry must never send the same message twice, and Medusa runs on Postgres only ([ADR 0013](0013-medusa-on-postgres-only.md)).

Medusa 2.23.1 ships a Notification Module. What the install does:

- `NotificationModuleService.createNotifications_` (`@medusajs/notification` `dist/services/notification-module-service.js`) de-duplicates on `idempotency_key` by listing existing rows and then inserting, inside one transaction but without a lock. The file's own comment says so: "At this point we should probably take a lock with the idempotency keys so we don't have race conditions." Two workers can both miss the row and both send.
- It sends inline, in the caller's request, with no retry, backoff or lease. A failed send is stored as `failure` and is retried only if someone calls `createNotifications` again with the same key.
- A channel maps to exactly one provider (`NotificationProviderService.getProviderForChannels`, `dist/services/notification-provider.js`), and the provider contract is one `send(notification)` call (`INotificationProvider`, `@medusajs/types` `dist/notification/provider.d.ts`). Consent, STOP and the verified number have no place in it, so every provider would have to read them itself.
- The published providers in the install are `@medusajs/notification-local` and `@medusajs/notification-sendgrid`. There is no Twilio, Resend or Expo provider from Medusa.

## Decision

1. **An in-repo outbox and worker** in `apps/medusa/src/modules/business-notifications`, following the repo's in-repo provider pattern (`src/modules/stripe`, `src/modules/stripe-tax`, `src/modules/better-auth`). Tables live in `medusa_infra` (`src/infra/postgres/schema.ts`, migration 2).
2. **The occurrence key is a unique constraint**, `(event, subject_type, subject_id, occurrence_id)` on `business_notification`, plus `(notification_id, channel)` on `business_notification_delivery`. Both rows are written with the producer's own transaction before any send, so a replayed Medusa event or a retried job adds nothing.
3. **Workers claim with `FOR UPDATE SKIP LOCKED` and a lease**, re-check consent at send time, back off on transient errors and move permanent ones to a failure queue (`GET /admin/notifications/failures`).
4. **Providers are small adapters**: Twilio's Messages REST resource over `fetch` (the repo has no Twilio SDK and adds none), and the `resend` and `expo-server-sdk` packages Payload already uses. No unverified third-party package is added.
5. **Off by default.** `BUSINESS_NOTIFICATION_CAPTURE_ENABLED` and `BUSINESS_NOTIFICATION_DISPATCH_ENABLED` start off. With no Twilio settings, SMS is suppressed with reason `sms_not_configured` and one JSON log line holding ids only; email and push still send. Email or push without settings fail closed into the failure queue.
6. **Tickets** use the same Resend adapter: `src/modules/ticket-delivery-email` registers under `TICKET_DELIVERY_SENDER` only when Resend is configured, so without it deliveries wait in `ticketing_delivery`.

## Consequences

- Medusa's `notification` table and Admin notification list stay empty. Staff read order messages through `/admin/notifications/failures` and `/admin/notifications/health` instead.
- Twilio and Expo take no idempotency key. A worker that dies after the provider accepted and before its own write can send once more after the lease (120 s) expires. Resend gets the delivery id as its key and does not repeat.
- Appointment events come from Payload. Each consultation booking, move or cancel writes a `scheduling-events` row in the slot's own transaction; the `relay-appointment-notifications` job (`src/modules/business-notifications/appointments.ts`) reads undispatched rows with the service account, enqueues them keyed on the row's occurrence key, then sets `dispatchedAt`. A notification therefore lags its booking by up to a minute, and the service account can read the scheduling log and stamp `dispatchedAt` on it.

## References

- Medusa Notification Module: https://docs.medusajs.com/resources/infrastructure-modules/notification
- Twilio Message resource: https://www.twilio.com/docs/messaging/api/message-resource
- Twilio webhook security: https://www.twilio.com/docs/usage/webhooks/webhooks-security
- Resend idempotency keys: https://resend.com/docs/dashboard/emails/idempotency-keys
- Expo push: https://docs.expo.dev/push-notifications/overview/
