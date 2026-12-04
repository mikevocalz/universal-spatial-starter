# Complete courier, shipping and delivery fulfillment providers

Status: **partly implemented, draft**: Uber Direct (test mode) and own-driver are built and verified against a local test double; the other providers, screens and a sandbox run are not done (see Progress). Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #98 and M4 white-glove; merged foundations must not be treated as completion.

## Implementation scope
Register actual Medusa fulfillment providers using installed interfaces; Uber Direct quote-to-dispatch/cancel/track first, Shippo parcel/labels/returns, DoorDash Drive, Roadie, ShipStation and own-driver adapter as distinct verified provider capabilities. Merchant/location credentials server-side; delivery zones, quote validity, dimensions, capacity, pricing, proof of delivery, signed webhooks and idempotent dispatch workflows. Preserve manual fulfillment and white-glove bookings. Add dispatch queue, labels, provider setup, tracking timeline and customer notifications via #126. Do not fallback blindly after ambiguous dispatch.

## Acceptance
Checkout selects an eligible quote, completes order, dispatches once, tracks, cancels with fee disclosure and reconciles signed out-of-order or duplicated events. Verify label/return for parcel and own-driver assignment/proof, currency and time/zone checks, sandbox credentials and recovery. Provider availability must be clearly gated; no production dispatch.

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

## Progress (2026-12-04)

Done and verified locally (unit + real-PostgreSQL HTTP integration, against a local Uber Direct test double; no Uber sandbox call was made):
- Fulfillment providers registered through Medusa's Fulfillment Module (`src/fulfillment-providers.ts`): `manual_manual` kept, `uber-direct_uber-direct` and `own-driver_own-driver` added and gated off unless configured (`GET /admin/delivery-providers` lists missing variable names, never values). Uber Direct is test-mode only; a partial credential set refuses to boot; any `live_mode: true` response is refused.
- Quote: `POST /store/carts/:id/delivery-quote` reads cart, address, phone, item dimensions (courier fit) and the linked stock location, stores a `delivery_quote` row and returns an HMAC-signed quote. The shipping method price comes only from the verified quote (forged price, other cart, other currency, expired quote refused); checkout re-checks freshness in the existing `completeCart` validate hook.
- Dispatch once: `order.placed` subscriber → `dispatch-delivery` workflow. A dispatch row is reserved under a Postgres advisory lock before Uber is called, and its id is Uber's `idempotency_key`; replays book nothing new.
- Ambiguous outcome: a lost response leaves the dispatch `ambiguous`, never retried automatically or sent to another provider. Staff recovery resends with the same key only inside Uber's 6-hour idempotency window, or marks it failed.
- Tracking: signed webhook (`POST /hooks/delivery/uber-direct`, HMAC-SHA256 over the raw body). Events are recorded once (unique provider event id); duplicates are answered without action; out-of-order events are kept on the timeline as stale; early events are replayed after booking. Medusa fulfillment is marked shipped/delivered from the events. Customer tracking `GET /store/orders/:id/delivery-tracking` (owner only).
- Cancel with fee disclosure: once a courier is assigned, staff must acknowledge the disclosed fee (`acknowledged_fee_minor`) before Uber is asked to cancel; the Medusa fulfillment is cancelled after.
- Own driver: assign driver, record progress, delivery requires proof (recipient name, time with offset, not in the future).
- Notifications: a narrow `DeliveryNotifier` port mirroring #126's outbox `enqueueNotification` contract (occurrence id = fulfillment id). Default is a logging notifier; #126 is not merged into this branch.
- Migration `Migration20261204002547` (delivery_dispatch, delivery_event, delivery_quote, delivery_driver).

Built but not verified:
- Real Uber Direct sandbox (needs the owner's test-mode credentials; none were used).
- Delivery through #126's outbox (port only; wiring waits for #126 on main).

Remaining:
- Shippo parcel labels/returns, DoorDash Drive, Roadie, ShipStation.
- Admin screens (dispatch queue, provider setup, timeline) and storefront courier selection/tracking UI; admin API routes exist.
- Delivery zones, own-driver capacity, quote-time window rules beyond expiry.
- Browser/native acceptance.

Tests: `pnpm --filter medusa test` with DB_HOST set (unit `src/__tests__/delivery-fulfillment.unit.spec.ts`, HTTP `integration-tests/http/delivery-fulfillment.spec.ts`, 6 tests).

New variables (`apps/medusa/.env.example`, `docs/ENVIRONMENT.md`): `UBER_DIRECT_CLIENT_ID`, `UBER_DIRECT_CLIENT_SECRET`, `UBER_DIRECT_CUSTOMER_ID`, `UBER_DIRECT_WEBHOOK_SIGNING_KEY`, `UBER_DIRECT_MODE=test`, `DELIVERY_OWN_DRIVER_ENABLED`, `DELIVERY_QUOTE_SECRET`.

## Skill ledger — implementation (2026-12-04)
- Loaded `engineering:testing-strategy` (plugin skill): test plan split unit (signing, state machine, webhook signature, error classification, courier fit) vs HTTP integration on PostgreSQL (quote → order → dispatch once → webhooks → cancel/recovery/own driver).
- Loaded `engineering:code-review` (plugin skill) on this diff before push; findings addressed in the same commit set.
- Read Uber Direct's public DaaS documentation (auth, delivery quotes, create/get/cancel delivery, webhooks, robo courier testing) and Medusa 2.23.1's installed `AbstractFulfillmentProviderService`, `createOrderFulfillmentWorkflow`, `createOrderShipmentWorkflow`, `markOrderFulfillmentAsDeliveredWorkflow` and `cancelOrderFulfillmentWorkflow` sources.
- No UI changed, so `design:ux-copy` and `design:accessibility-review` were not needed. Web Designer Pro, Impeccable, Callstack native testing and the installed Payload skill: not used (no UI or Payload change).
