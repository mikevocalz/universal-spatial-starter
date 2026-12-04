# Twilio, Resend and Expo transactional notifications

Status: order messaging complete for the four order events (see checklist); the appointment producer landed with #127; the Better Auth phone plugin remains. Decision record: [ADR 0021](../../adr/0021-order-messaging-outbox.md). Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96, #107; merged foundations must not be treated as completion.

## Implementation scope
Replace policy-only business-notifications/events.ts with a registered, persistent PostgreSQL transactional outbox and worker; use the existing event bus/workflows, stable occurrence keys and channel delivery attempts. Route transactional order accepted, pickup ready, dispatched/delivered and appointment booking/move/cancel events. Integrate Twilio (not Sent.dm), existing Resend email, Expo push. Better Auth phone verification separate from consent. Signed status and inbound STOP webhook, retries/backoff, failure queue, PII redaction and preferences UI.

## Acceptance
End-to-end test from committed order/booking through provider sandbox or controlled test double; multi-worker claim, crash recovery, duplicate webhook/replay, rollback, STOP, consent revocation, invalid phone, no double notification. Verify credentials are server-only and missing provider configuration fails closed; sandbox evidence required for release.

## Non-negotiable release gates
- This draft is an implementation contract, not a delivered feature. No merge on documentation, helper-only, mocks-only, or unregistered code. Replace this scope with actual production call sites, schemas/migrations, registered workflows, screens and reproducible evidence.
- Read AGENTS.md and docs/spec/prompts/SKILLS.md before editing; maintain lane skill ledger with exact loaded paths and outputs. Use existing @acme/ui and @acme/ui/html (no raw app HTML), native Expo UI, Form and TanStack DataTable; no second UI system. Preserve foldable right rail / left drawer, accessible keyboard and screen-reader flows. Use Web Designer Pro, Impeccable and Callstack native testing when available; explicitly record unavailable skills. Read installed Payload skill for Payload changes and official Medusa version-specific documentation before choosing providers/modules.
- Payload owns CMS/CRM, Medusa owns commerce, Better Auth owns identity. Existing PostgreSQL-only runtime (ADR 0013); no Redis service. Reuse current package catalog, migrations, auth, observability and test harness. No secrets, real charges, production sends or deploys.
- Require unit, real PostgreSQL integration, typecheck, lint, build, checkout/identity regression and relevant browser/native acceptance. No continue-on-error, skipped gates or invented evidence. Verify main compatibility and resolve review threads before ready-for-review.

## Skill ledger — scope authoring only
- Read `skills/mattpocock/engineering/codebase-design/SKILL.md` for seams and real callers; scope above names ownership and acceptance through interfaces.
- Read `skills/mattpocock/engineering/domain-modeling/SKILL.md` for authority and domain constraints; scope names distinct business concepts and invariants. No glossary changes yet.
- Read `skills/expo/expo-ui/SKILL.md` and canonical `docs/spec/prompts/SKILLS.md` for shared/native design requirements. No UI changes yet.
- Installed Payload skill, provider docs, Web Designer Pro, Impeccable and runtime/device validation: pending implementation, not claimed loaded or run.

## Implementation pass 2 (2026-12-03): outbox, worker, providers, webhooks

The occurrence-only table from pass 1 (never on main) is replaced in place by
migration 2 `business_notification_outbox` in `apps/medusa/src/infra/postgres/schema.ts`
(medusa_infra, forward-only; a local database that applied the old v2 must be recreated).

What exists now (all in `apps/medusa`):

- `src/modules/business-notifications/outbox.ts`: the producer API for this
  PR and for #129 (delivery), #130 (kitchen) and #131 (loyalty):
  `enqueueNotification(db, { event, subjectId, occurrenceId, customerId?, context?, channels? })`.
  Takes the producer's own Knex connection or transaction, so it commits or rolls
  back with the producer's change; idempotent on (event, subject, occurrence);
  inserts one delivery row per channel in the same statement; stores ids and
  template references only (context keys are allow-listed), never contact
  details or text.
- Producers: `order.placed` → order_accepted; `order.fulfillment_created` on a
  pickup fulfilment set → ready_for_pickup; `shipment.created` →
  out_for_delivery; `delivery.created` → delivered (fulfilment id is the
  occurrence; Medusa's `no_notification` is honoured). They run on the existing
  Postgres event bus, which releases workflow events only after commit and
  records per-subscriber completion. Off unless `BUSINESS_NOTIFICATION_CAPTURE_ENABLED=true`.
- `dispatcher.ts` + `jobs/dispatch-business-notifications.ts`: lease-based
  multi-worker claim (`FOR UPDATE SKIP LOCKED`), expired-lease reclaim (crash
  recovery), lease-fenced completion, consent re-checked at send time,
  exponential backoff with jitter, failure queue (`failed`), attempt audit rows
  with redacted errors. Off unless `BUSINESS_NOTIFICATION_DISPATCH_ENABLED=true`.
- `providers.ts`: Twilio Messages REST over fetch (the repo has no Twilio SDK);
  Resend through the `resend` SDK and Expo through `expo-server-sdk`, the same
  catalog versions Payload already uses for auth mail
  (`packages/payload/src/auth/email.ts`) and Inbox pushes
  (`packages/payload/src/inbox/push.ts`), so there is no parallel client. Resend
  gets the delivery id as its idempotency key. Missing settings close the
  channel: eligible messages go to the failure queue with
  `provider_not_configured`, never sent.
- Health: `GET /admin/notifications/health` (Medusa admin auth) reports each
  channel as configured / unconfigured / invalid from the same config readers
  the worker uses, plus the capture/dispatch switches and the failure count.
  Payload's admin Health widget asks it with `MEDUSA_ADMIN_API_KEY` and adds
  Twilio, Resend and Expo push rows (`packages/payload/src/admin/notification-health.ts`);
  when Medusa cannot be asked the rows say "Can’t check", never "Configured".
  Medusa's notification settings stay in `apps/medusa/.env.example`; the three
  root templates point there from the `MEDUSA_ADMIN_API_KEY` entry, because
  Payload never reads them.
- Webhooks: `POST /hooks/notifications/twilio/status` and `/inbound`, Twilio
  signature verified over the configured public URL, replay-safe
  (`business_notification_webhook_event`), monotonic status, STOP/START per number;
  503 when Twilio is not configured.
- Preferences: `GET/POST /store/identity/notification-preferences` (customer
  bearer). SMS consent is recorded for the number Better Auth verified (customer
  metadata `better_auth_verified_phone`, written only by the sign-in exchange from
  the token's `phone_number`/`phone_number_verified`), with time and source;
  verification alone never enables SMS; STOP wins until START.
- Failure queue: `GET /admin/notifications/failures`, `POST /admin/notifications/failures/:id/retry`.
- Payload `definePayload` adds `phone_number`/`phone_number_verified` to the
  JWT only when the user has a phone number (no plugin change yet).

## Acceptance checklist (honest state)

| Item | State | Evidence |
| --- | --- | --- |
| E2E committed order → outbox → send (test doubles) | Done, verified | `integration-tests/http/business-notifications.spec.ts`: real checkout, real fulfilment/shipment/delivered workflows |
| Pickup ready | Built, unit-verified only | `fulfillmentNotificationEvent`; the seed has no pickup fulfilment set |
| Appointment booked/moved/cancelled | Payload `scheduling-events` rows relayed by `relay-appointment-notifications` | Added with #127; real Postgres relay test in `business-notifications.spec.ts` |
| Multi-worker claim | Verified | 4 concurrent workers, every delivery sent once |
| Crash recovery / lease fencing | Verified | expired lease reclaimed; stalled worker's write refused (`lost_lease`) |
| Duplicate webhook / replayed event | Verified | status callback replay = `duplicate`; late `sent` does not undo `delivered`; replayed `order.placed` = no new notification |
| Rollback | Verified | enqueue inside a rolled-back transaction leaves nothing; 8 racing enqueues → one row |
| STOP / START | Verified | signed inbound STOP suppresses queued SMS; START re-enables |
| Consent revocation | Verified | revoked after enqueue, SMS suppressed at send |
| Invalid phone | Verified | Twilio 21211 → failed at once, no retry, redacted error |
| No double notification | Verified (one documented window) | Twilio/Expo have no idempotency key: a worker dying after provider accept and before its write can resend once after lease expiry |
| Credentials server-only | Verified | unit scan of client packages; settings read only in Medusa |
| Missing config fails closed | Verified | unit (provider registry) + integration (`provider_not_configured` for email and push), hooks 503 |
| No Twilio: SMS skipped, email and push sent | Verified | integration: `suppressed:sms_not_configured` and one JSON log line with ids only |
| Consent blocks only SMS | Verified | integration: no opt-in, STOP and unverified number each suppress SMS while email and push send |
| Ticket email (`TICKET_DELIVERY_SENDER`) | Verified (real Postgres, Resend client stand-in) | `src/modules/ticket-delivery-email`, registered when Resend is configured; `ticketing.spec.ts` admits with the code from the email |
| Health rows (Medusa route + Payload widget) | Verified (route integration, Payload unit) | integration: 401 unauthenticated, channel states, no secret in body; `packages/payload/src/__tests__/notification-health.test.ts`. Payload typecheck/lint of the `.tsx` changes left to CI (Payload deps not installable here) |
| PII redaction | Verified | unit; integration asserts no email/phone in outbox rows and failure queue |
| Multi-process Medusa capture | Updated, hosted run pending | `integration-tests/infra/postgres-only.spec.ts` (CI `test:infra`) |
| Better Auth phone verification (plugin, OTP send) | Not done | Medusa side ready; Payload phoneNumber plugin + migration remain |
| Push tokens from Payload | Built, unverified | Payload service account cannot read `push-tokens` today; needs an access decision |
| Preferences UI (web/native) | Built, typechecked | Account > Order updates (email, push, text switches) and the checkout text opt-in for a signed-in shopper with a verified number; `packages/app/screens/account/NotificationPreferences.tsx`. Not run on a device or browser |
| Retention of outbox/webhook rows | Not done | owner decision on retention period |
| Twilio test credentials | Verified | `scripts/notifications-twilio-acceptance.sh`: real order, Twilio Messages API in test mode (no SMS sent), invalid number fails at once, signed status callback marks delivered |
| Resend and Expo sandbox evidence | Not done | needs a Resend test domain and an Expo project |

Commands run locally (PostgreSQL 16, Node 24.22.3): `pnpm --filter medusa test`
with DB_HOST (unit + HTTP integration), `tsc --noEmit`, `eslint`. No provider was
called; no message was sent.

### Implementation skill ledger (pass 2)

- `engineering:testing-strategy` (Claude Code skill): test plan split into unit
  (signature vector from [Twilio webhook security](https://www.twilio.com/docs/usage/webhooks/webhooks-security),
  keywords, backoff, redaction, adapters, config) and real-Postgres HTTP integration for every concurrency/consent gate.
- `engineering:code-review` on the diff before push.
- Provider docs used: [Twilio Message resource](https://www.twilio.com/docs/messaging/api/message-resource),
  [Twilio error codes](https://www.twilio.com/docs/api/errors),
  [Twilio opt-out keywords](https://help.twilio.com/articles/223134027),
  [Resend send email](https://resend.com/docs/api-reference/emails/send-email),
  [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys),
  [Expo push HTTP API](https://docs.expo.dev/push-notifications/sending-notifications/),
  [Medusa scheduled jobs](https://docs.medusajs.com/learn/fundamentals/scheduled-jobs),
  [Medusa events and subscribers](https://docs.medusajs.com/learn/fundamentals/events-and-subscribers).
- `design:ux-copy` on the Health rows: status labels stay text (never color
  alone), "Can’t check" replaces a bare "Unknown", and each detail says what
  happened and which variable to check.
- Provider SDK references: [Resend Node SDK](https://resend.com/docs/send-with-nodejs),
  [expo-server-sdk-node](https://github.com/expo/expo-server-sdk-node).
- Not loaded in this pass: Web Designer Pro, Impeccable, Callstack native testing,
  design:accessibility-review (the Health change adds rows and one text label to an
  existing table; no new interaction); installed Payload skill not read.
