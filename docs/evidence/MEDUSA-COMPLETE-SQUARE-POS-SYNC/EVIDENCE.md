# Square POS and Medusa sync: implementation evidence (pass 2, 2026-12-03)

Scope and gates: [SKILLS.md](SKILLS.md). Pass 1 built the sync ledger, webhook
inbox, outbox and imports. Pass 2 adds the merchant-token seam to Payload, the
point of sale (carts, checkouts, split tender, refunds, registers, roles), the
explicit catalog source, catalog export, reconciliation of POS totals and stock
drift, and runs the point of sale against the real Square Sandbox.

Results are labelled: **mocked** (no database, no Square), **real Postgres**
(Medusa on a throwaway database, Square replaced by the recorded double in
`apps/medusa/integration-tests/square-fake.ts`), **Square Sandbox** (real
Sandbox API, Sandbox seller only) and **hardware** (none in this pass).

## What exists now

| Part | Where |
| --- | --- |
| Shared request/response types for the POS and box office | `packages/commerce/square-pos/contract.ts`, imported as `@acme/commerce/square-pos` |
| Merchant tokens for Medusa | `POST /payload-api/square/access-token` in `packages/payload/src/square-host/host.ts` (closed unless `SQUARE_SERVICE_SECRET`); Medusa's broker in `apps/medusa/src/square-sync.ts` (`SQUARE_ACCESS_TOKEN_URL`) |
| Typed Square client, scopes per call | `apps/medusa/src/modules/square-sync/api.ts` |
| Point of sale engine | `apps/medusa/src/modules/square-sync/pos.ts` |
| POS tables (staff, carts, checkouts, payments, refunds, register sessions, cash movements) | `apps/medusa/src/modules/square-sync/models/pos.ts`, `migrations/Migration20261204020611.ts` |
| Payment provider recording money Square took | `apps/medusa/src/modules/square-pos-payment/index.ts` (`pp_square-pos_square-pos`) |
| Medusa cart and order workflows for the POS | `apps/medusa/src/square-pos.ts` |
| Box-office payments for ticketing | `apps/medusa/src/square-box-office.ts` |
| Routes | `apps/medusa/src/api/admin/square-pos/**`, `apps/medusa/src/api/admin/square-sync/**` |
| Recovery job | `apps/medusa/src/jobs/process-square-sync.ts` (inbox, outbox, then `recoverCheckouts`) |

## Rules the code enforces

- **Medusa owns the sale.** Carts are priced by Medusa's workflows in the location's region and sales channel. The Square order carries Medusa's unit prices, one order discount and amount charges for tax and shipping, so Square's total equals Medusa's; a mismatch fails the checkout before any payment.
- **Paid means read back from Square.** A checkout is paid only when Square answers the order `COMPLETED` with exactly our payment ids as tenders, each with the same amount, currency, order and location.
- **One order per sale.** One live checkout per cart (partial unique index), one checkout per idempotency key, and the Medusa order is created under the checkout's row lock through `completeCartWorkflow`, which answers the existing order for a completed cart.
- **No money left charged on failure.** A split tender uses delayed capture and one PayOrder ([Pay for orders](https://developer.squareup.com/docs/orders-api/pay-for-orders)). A declined part cancels the approved parts; a Medusa failure after Square took the money refunds it.
- **Retries repeat, never re-charge.** Every Square write uses a key derived from the checkout (40 hex characters, inside Square's 45-character limit), so a retry, a race or the recovery job sends the same request.
- **Refunds at Square first.** Refunds go to Square and then onto the Medusa order with `refundPaymentWorkflow`; the Admin refund route is refused for these payments.
- **Isolation.** Every POS and sync route resolves the staff member's role in the binding's organization on the server. A row of another organization answers 404; a role without the permission answers 403.
- **Explicit source of truth.** Each binding names its catalog owner (`medusa`, `square` or `none`) and whether customers and orders are imported. Inventory owner stays per location.
- **Stock counted once.** Online and POS sales at either kind of synced location go to Square as one adjustment per order line. At a Square-owned location the next Square count then overwrites Medusa's decrement instead of adding to it. Pass 1's known limitation (sales at Square-owned locations never reaching Square) is fixed.
- **Tokens stay in Payload.** Medusa asks for a token per call with the scopes that call needs, keeps it at most five minutes in memory, and never stores it.

## Acceptance checklist

| Item | State | Label and test |
| --- | --- | --- |
| Duplicate webhook processed once | Verified | real Postgres, `square-sync.spec.ts` "receives only signed..." and "applies Square counts..." |
| Out-of-order versions (counts, orders, payments, refunds, customers, catalog) | Verified | real Postgres, `square-sync.spec.ts` |
| Concurrent inventory deltas | Verified: six parallel subscribers enqueue three lines once; four parallel dispatchers send each key once | real Postgres, `square-pos.spec.ts` "sends an inventory write once..." |
| Crash recovery of in-flight outbox rows | Verified: the worker's connection is terminated mid-send, the claim rolls back, the next run resends under the same key | real Postgres, same test |
| Crash recovery of a paid checkout without its order | Verified: `recoverCheckouts` completes it to the same Medusa order | real Postgres, "refunds Square's payments when Medusa cannot..." |
| Rollback on partial failure | Verified: declined second card cancels the first; Medusa failure refunds the device payment | real Postgres and **Square Sandbox** (decline path) |
| Cross-merchant denial | Verified for carts, checkouts, refunds, sync lists and binding actions | real Postgres, "gives the connecting staff member the manager role..." |
| Card sale, one Medusa order, matching totals | Verified | **Square Sandbox** `square-sandbox.spec.ts` and real Postgres |
| Split card and cash with PayOrder, drawer counts | Verified | **Square Sandbox** and real Postgres |
| Gift card tender | Verified with Square's `cnon:gift-card-nonce-ok` | **Square Sandbox** |
| Partial refund | Verified | **Square Sandbox** and real Postgres |
| Catalog export (Medusa-owned) | Verified: objects created in the Sandbox seller's catalog and mapped back | **Square Sandbox** |
| Terminal checkout | Verified against the double only | real Postgres; **not** run on a Sandbox Terminal device |
| Real OAuth grant through Payload for these calls | **Not verified.** The Sandbox suite uses the seller's personal Sandbox token, not a merchant grant through the token route. The token route itself is verified on real Postgres in `host.integration.test.ts` | real Postgres |
| Real signed webhooks from Square | Verified: a Sandbox subscription (13 event types) delivered to a local Medusa through a tunnel. 27 real deliveries (catalog, inventory, order, payment, refund, customer create/update/delete) became 27 inbox rows with 27 distinct event ids, all applied; unsigned probes were refused 401; about 20 events Square redelivered itself after the dev server restarted mid-burst each landed once; three real Square-signed deliveries replayed byte for byte answered `duplicate: true` and only raised `duplicate_count` | **Square Sandbox** (manual run, local recording proxy between the tunnel and Medusa) |
| Hardware (Terminal, readers, Tap to Pay) | **Not started in this lane; no device support is claimed** | none |

## Commands run (local Postgres 18 on port 55438, Node 24, macOS)

| Command | Result | Label |
| --- | --- | --- |
| `apps/medusa`: `tsc --noEmit` (main, admin, storefront projects) | clean | — |
| `apps/medusa`: `eslint` on changed files | clean | — |
| `packages/payload`: `tsc --noEmit`, `eslint src/square-host src/handler.ts` | clean | — |
| `packages/commerce`: `tsc --noEmit`, `eslint square-pos` | clean | — |
| `jest src/__tests__/square-pos.unit.spec.ts src/__tests__/square-sync.unit.spec.ts` | 29/29 | mocked |
| `jest integration-tests/http/square-pos.spec.ts integration-tests/http/square-sync.spec.ts` | 14/14 | real Postgres |
| `SQUARE_TEST_DATABASE_URL=… node --test src/auth/square/*.test.ts src/square-host/*.test.ts` (packages/payload) | 40/40 | real Postgres; OAuth provider mocked |
| `pnpm --filter medusa test:square-sandbox` (reads the Keychain service `square-sandbox`) | 5/5, including an outbox inventory adjustment sent once | **Square Sandbox** |

The Sandbox runs found two bugs the double did not:

- PayOrder with the `order_version` CreateOrder returned answers 409 once
  payments are attached, because attaching a payment moves the order's
  version. PayOrder is now sent without it.
- Square retired `adjustment.location_id` at API version 2026-07-15, so every
  outbound inventory adjustment answered `API_VERSION_INCOMPATIBLE`. The
  client now sends `from_location_id` and `to_location_id`.

## Open

- Real merchant OAuth through Payload end to end (issue #110), then rerun the Sandbox suite with the token route instead of the seller token.
- `terminal.checkout.updated` and `terminal.refund.updated` deliveries (subscribed, not triggered: no Terminal device).
- Terminal checkout on a Sandbox Terminal device code, and every hardware path (native lane).
