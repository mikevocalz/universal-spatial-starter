# Square POS sync: implementation evidence (pass 1, 2026-12-03)

Scope and gates: [SKILLS.md](SKILLS.md). This pass built the server side of the
sync in Medusa. It is still a draft: the provider credential bridge, the POS
register and every device path remain open, and nothing here was run against a
real Square Sandbox account or any hardware.

## What exists now

| Part | Where | Notes |
| --- | --- | --- |
| Registered module, 11 tables, migration | `apps/medusa/src/modules/square-sync/{models/ledger.ts,migrations/,service.ts,index.ts}`, `medusa-config.ts` | Generated with `medusa db:generate squareSync`. Every row is scoped to a merchant binding. |
| Sync engine | `apps/medusa/src/modules/square-sync/engine.ts` | Bindings, location selection with one stock owner per location, variation registration, webhook inbox, version-aware handlers, outbox, imports, reconciliation, dashboard overview. Idempotency rules are unique indexes plus `ON CONFLICT`. |
| Webhook receiver | `apps/medusa/src/api/hooks/square-sync/route.ts`, raw-body middleware in `src/api/middlewares.ts` | HMAC-SHA256 over the exact subscription URL and bytes, constant-time compare, 1 MB cap, payload validated before storing. Answers 404 until `SQUARE_SYNC_WEBHOOK_URL` and `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY` are set (`.env.example`). |
| Admin API | `apps/medusa/src/api/admin/square-sync/**` | Overview, connect, disconnect, select locations, register a variation, import, reconciliation, replay an event, resolve a conflict, process now. |
| Dashboard | `apps/medusa/src/admin/routes/settings/square/page.tsx` (Settings > Square sync) | Capability badges, inbox/outbox counts, locations, conflicts with Mark resolved, reconciliation, recent events with Replay. |
| Worker | `apps/medusa/src/jobs/process-square-sync.ts` (every minute, Postgres-backed scheduled job) | Applies the inbox; sends the outbox only when a Square client is registered. |
| Online sale to Square | `apps/medusa/src/subscribers/square-sale.ts` | `order.placed` reads the order's reservations and queues one Square ADJUSTMENT (IN_STOCK to SOLD) per line at a Medusa-owned location, with a per-binding, per-order, per-line idempotency key. |
| Square REST client | `apps/medusa/src/modules/square-sync/api.ts` | Sandbox base URL only, `Square-Version: 2026-11-18`, caller-supplied token source, errors carry status and code but never the provider body. |

### Rules the code enforces

- Duplicate webhook deliveries: one inbox row per (merchant, event id); repeats only increment `duplicate_count`.
- Out-of-order inventory: Square counts are absolute and applied only when `calculated_at` is newer than the stored watermark. Duplicate, replayed or older counts cannot move stock.
- Direction: a location takes Square counts only when its direction is `square_to_medusa`. A `medusa_to_square` location ignores Square counts, which prevents an echo loop, and pushes online sales as deltas through the outbox. A stock location can follow only one Square location (unique index), so a sale is never pushed twice.
- Imported POS orders, payments and refunds are records only. Nothing creates, captures or refunds a payment, Medusa's payment module stays empty (asserted), and order import never changes stock, because POS sales already arrive through the count channel. Square stays separate from the Stripe provider.
- Version-aware conflicts: older order, customer, payment and refund updates are ignored. A payment that comes back with a different order, amount or currency is quarantined through the existing `matchExternalPayment` as `payment_mismatch`, and the first record is kept. Refunds are handled the same way. Unmapped variations, fractional counts and deleted mapped variations open conflicts instead of guessing.
- Disconnect and reconnect: disconnecting retires the binding's locations, cancels its queued writes and ignores its unprocessed events. Events that arrive while disconnected are kept for audit but never applied. Reconnecting creates a new binding with no mappings, and old events cannot be replayed into it. An `oauth.authorization.revoked` event disconnects the binding.
- Customers: Square customers are linked only to existing Medusa customers by email, and Medusa never creates one. The ledger stores a SHA-256 of the normalized email, not the address.
- Concurrency: inbox and outbox rows are claimed with `FOR UPDATE SKIP LOCKED`. Event handlers hold the binding `FOR SHARE`, and disconnect takes it `FOR UPDATE`. The watermark row lock serializes the stock write for one variation and location.

## Acceptance checklist

| Acceptance item | State | Evidence |
| --- | --- | --- |
| Connect sandbox merchant | **Built, partly verified.** The binding API is verified on real Postgres. **Not verified:** a real Square Sandbox OAuth grant, and checking the merchant id against Payload's Square connection (it is typed by staff today). | `square-sync.spec.ts`: "connects a Sandbox merchant..." |
| Select stock locations | Done and verified (unknown stock location refused, one owner per location) | same test |
| Import catalog and customer/order | Engine and route verified against a recorded Square double (two-page catalog, SKU match, unmatched to conflict, stale version ignored, customers linked never created, orders only at selected locations). **Not verified with real Square**: no credential bridge (see below). | same test |
| Change inventory in configured direction | Verified both ways on real Postgres with Medusa's inventory module and a real checkout: Square to Medusa absolute counts; Medusa to Square a queued ADJUSTMENT from a placed order, retried under the same idempotency key | "applies Square counts..." and "pushes an online sale..." |
| Replay duplicate or out-of-order events | Verified: duplicate delivery, 10:01, 10:05 and 10:03 delivered out of order, admin replay of an old event, all leaving stock at the newest count | "applies Square counts..." |
| Disconnect and reconnect without leakage | Verified | "disconnects and reconnects..." |
| Reconcile refunds, no duplicate payment or inventory deduction | Verified: duplicate and late payment events, refund pending then completed, mismatch quarantined, reconciliation shows `partially_refunded`, zero Medusa payments, stock unchanged | "records POS payments and refunds..." |
| Real PostgreSQL concurrency and access tests | Concurrency verified: four parallel `processInbox` workers over 10 events, each handled exactly once with the newest count winning. Admin routes are behind Medusa's `/admin` authentication, and the webhook is closed without config and refuses unsigned or forged bodies. **Not added:** a dedicated database-role access test. | as above |
| Reconciliation dashboard | Built (Settings > Square sync). Type-checked and linted; **not opened in a browser** in this pass | `src/admin/routes/settings/square/page.tsx` |
| POS register, checkout, receipts, refunds, cash closeout, scanner | **Not started** | — |
| Square Terminal, native reader, Tap to Pay | **Not started; no device support is claimed.** These need capability gating, Expo development builds, a Margelo react-native-skills native path and physical hardware | — |

### Provider sandbox gate (open)

Merchant OAuth tokens live only in Payload's private schema, and the existing
design says tokens never cross to Medusa. Medusa therefore registers no Square
client (`SQUARE_SYNC_API` in `apps/medusa/src/square-sync.ts`). Imports return
503 and outbound adjustments stay queued until a reviewed bridge exists. One
option is a Payload server-to-server proxy that makes the Square calls itself,
so tokens never leave Payload. That bridge, a Sandbox application with the
`ITEMS_READ`, `INVENTORY_READ/WRITE`, `ORDERS_READ`, `PAYMENTS_READ` and
`CUSTOMERS_READ` scopes, and the second webhook subscription are owner
decisions and have not been run.

### Physical hardware gate (open)

No reader, Terminal or Tap to Pay work was done, and none is claimed.

### Known limitation

A `square_to_medusa` location takes Square's on-hand count as the truth.
Online orders fulfilled from such a location are not pushed to Square, so the
next Square count overrides them. Configure online fulfillment from
`medusa_to_square` locations. Two-way ownership of one location is deliberately
unsupported.

## Commands run (local Postgres 16, Node 24.22.3)

- `pnpm --filter medusa typecheck` (main project): clean. The admin and storefront projects report only pre-existing errors from the local partial install (`packages/ui` and `packages/commerce` without their own `node_modules`), none in changed files.
- `eslint` in `apps/medusa`: clean.
- Unit (`src/__tests__/square-sync.unit.spec.ts`): signature, payload validation, quantity and reconciliation rules, knex parameter rewriting, sandbox-only client, webhook settings.
- Integration (`integration-tests/http/square-sync.spec.ts`, `medusaIntegrationTestRunner` on Postgres): 6/6 passed.

## Skill ledger (this pass)

- `engineering:testing-strategy` (plugin skill): produced the unit and integration split above.
- `design:accessibility-review` (plugin skill): gave the repeated Replay and Mark resolved buttons distinct accessible names. State is shown as badge text, not colour alone.
- `design:ux-copy` (plugin skill): verb-first actions ("Process events now"), and empty and error states that say what to do next.
- `engineering:code-review` (plugin skill): run on this diff before push. The findings it fixed are listed in the commit message.
- Not loaded, recorded as unavailable for this pass: Web Designer Pro, Impeccable, Callstack native testing, the Margelo react-native-skills (no native code was written), and the Payload skill (no Payload change).
- Square references used: [Webhooks reference](https://developer.squareup.com/reference/square/webhooks), [Validate webhook signatures](https://developer.squareup.com/docs/webhooks/step3validate), [Inventory BatchChangeInventory](https://developer.squareup.com/reference/square/inventory-api/batch-change-inventory), [Catalog ListCatalog](https://developer.squareup.com/reference/square/catalog-api/list-catalog), [Orders SearchOrders](https://developer.squareup.com/reference/square/orders-api/search-orders), [Customers ListCustomers](https://developer.squareup.com/reference/square/customers-api/list-customers), [Idempotency](https://developer.squareup.com/docs/build-basics/common-api-patterns/idempotency).
