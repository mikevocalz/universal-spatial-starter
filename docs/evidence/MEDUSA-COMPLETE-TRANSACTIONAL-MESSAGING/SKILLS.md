# Twilio, Resend and Expo transactional notifications

Status: partial implementation draft; durable order-acceptance capture only. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96, #107; merged foundations must not be treated as completion.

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

## Implemented slice: durable accepted-order occurrence

The existing Medusa 2.23.1 PostgreSQL event bus loads an `order.placed`
subscriber with a stable subscriber ID. It writes at most one
`order_accepted` occurrence per persisted order. Capture is explicitly off
unless `BUSINESS_NOTIFICATION_CAPTURE_ENABLED=true`; no provider or dispatch
worker is initialized. The forward-only Medusa infrastructure schema adds an
order ID, event, repeated occurrence ID and creation time only. It stores no
email, phone, token, or message content. Future producers may reserve an
occurrence with their own PostgreSQL transaction via the same adapter.

This listener runs after the commerce operation, not inside its transaction.
It is a replay-safe handoff from the existing event bus, **not** yet the full
domain-transaction outbox. The existing consent policy still makes verification,
opt-in, and STOP separate signals; no recipients or channels are resolved by
the collector.

### Evidence and remaining requirements

- Actual local disposable PostgreSQL 19 development build and Knex, from the
  unchanged production helper and migration: first migrate applied 1 and 2,
  second was a no-op; 16 simultaneous identical writes created one row; the
  persisted fields were exact, malformed IDs failed, and a caller-rolled-back
  reservation left no row and could be retried. Strict targeted TypeScript
  compilation passed.
- Added a check to the existing multi-process Medusa infrastructure suite:
  after one of six real checkout requests succeeds, its worker must capture
  exactly that order with the opt-in enabled only on the test worker. This
  registered application-level test awaits hosted execution. No live migration,
  sandbox delivery, or provider calls were made.
- Remaining: true producer-transaction wiring (including appointments and
  fulfillment stages), provider dispatch and independent per-channel attempts,
  rechecking consent/STOP before send, signed/replay-safe webhook handling,
  retry/claim/dead-letter, retention, preference UI and complete end-to-end gates.
  Do not enable this accumulator for real traffic before retention and dispatch
  ownership are agreed.

### Implementation skill ledger

- Repo `AGENTS.md`, `docs/spec/prompts/SKILLS.md`, and vendored
  `skills/mattpocock/engineering/{codebase-design,domain-modeling,tdd}/SKILL.md`:
  used the current event/connection seam; isolated capture from outbound
  delivery; tested uniqueness and rollback at the database interface.
- [Medusa events and subscribers](https://docs.medusajs.com/learn/fundamentals/events-and-subscribers)
  and installed repository contract in `apps/medusa/src/subscribers/delivery-slot-order.ts`:
  reused the current Medusa 2.23.1 subscriber and connection conventions.
- No Payload file or communications provider setup in this slice.
