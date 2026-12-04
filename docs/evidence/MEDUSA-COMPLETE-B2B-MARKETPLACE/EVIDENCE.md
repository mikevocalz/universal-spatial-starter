# B2B and marketplace: what is built and verified (2026-12-04)

Draft evidence for PR #132. It records what this branch does, what ran, and what is still missing. **The PR is not ready to merge**: invoices, payment-refund reversals, vendor sign-in, the storefront and Admin screens, and every payout gate are still open (see "Remaining").

Base: `main` merged at `ee985c0`. No other draft branch is stacked: #123 (industry controls), #125 (CRM) and #126 (messaging) are not merged into this branch, and nothing here calls their APIs.

## Acceptance checklist

| Acceptance item | State | Evidence |
| --- | --- | --- |
| Approved buyer receives correct negotiated prices | **Done, verified** on PostgreSQL | `integration-tests/http/b2b.spec.ts` "prices an approved buyer…": the Store API product read, a cart line, a bulk tier (`min_quantity` 10) and a completed checkout at the price-list price |
| Unauthorized customer cannot read or purchase at wholesale price | **Done, verified** | Same spec: anonymous, unrelated and pending-account customers read and buy at retail; after suspension the stale wholesale bag is refused at `/complete` and no order exists; the store API cannot add a group; Medusa Admin's own membership routes and group delete are refused for business groups. A mutation run with the checkout guard removed made that test fail. |
| Quote conversion creates one order at agreed terms | **Done, verified** | `b2b.spec.ts` "converts the quote into one order…": three concurrent accepts plus a repeat give one order (the draft's id), one `replayed: false`; the order carries the quoted lines, `item_subtotal`, payment terms, PO number and approver. Refusals: plain buyer (authority), outsider (404), missing or malformed PO, suspended account, the priced-for buyer leaving the account, price drift after issue, expiry, withdrawal, a draft that is not a business buyer's, a second quote on one draft |
| PO approval and invoices reconcile | **Partly built** | PO numbers are captured, validated and required per account (`po_required`); only an approver or admin of the account can commit it. **No invoice document or invoice-to-payment reconciliation exists yet.** |
| Vendor cannot access another vendor's records | **Done, verified** (with test-minted vendor tokens) | `integration-tests/http/marketplace.spec.ts`: products (list and by id), orders (list and by id, other vendors' lines and the customer's email absent), fulfillments of another vendor's or an unowned line (404), commissions; a vendor token gets 401 on `/admin/*`, staff and anonymous tokens get 401 on `/vendors/*`; suspended vendor and unknown vendor person refused. **Vendor sign-in is not wired** (see Remaining). |
| Split fulfillment / refund and commission ledger tested | **Fulfillment and returns verified; payment refunds not covered** | Each vendor ships only its own lines through `createOrderFulfillmentWorkflow`; the other vendor's line stays unfulfilled. Ledger: accruals on `order.placed` (15% of 400.00 = 60.00; 10% of 299.97 = 30.00, rounded half away from zero), idempotent on redelivery; a received return of 1 of 3 reverses exactly a third once; reconciliation balances, and a tampered entry is reported. `src/__tests__/marketplace-commission.unit.spec.ts` proves partial reversals sum exactly to the accrual. **A refund without a return (`payment.refunded`) does not reverse commission yet.** |
| Marketplace payment release requires separate security, compliance and sandbox gates; no production payouts | **Held: nothing pays out** | The ledger has no payout state and no code reads it to move money. No Stripe Connect or other payout provider is added. |

## What the code does

- `src/modules/b2b`: business accounts (status, payment terms, PO requirement), buyers with roles (`buyer`, `approver`, `admin`), and quotes (the agreed lines and terms of a Medusa draft order). Migration `Migration20261204001521`.
- `src/b2b/accounts.ts`: an account owns a Medusa customer group. Its buyers are in that group, and in `MEDUSA_WHOLESALE_APPROVAL_GROUP_ID` when set, **only while the account is approved**; approve, suspend, add and remove buyer keep that invariant under a per-account lock. Negotiated prices are ordinary Medusa price lists whose rule is `customer.groups.id` = the account's group, so Medusa core prices product reads, carts and draft orders.
- `src/api/b2b-guards.ts`: refuses `POST /admin/customer-groups/:id/customers`, `POST /admin/customers/:id/customer-groups` and `DELETE /admin/customer-groups/:id` for business groups.
- `src/b2b/price-guard.ts`, called from the existing `completeCartWorkflow` validate hook: re-prices a signed-in customer's lines for their groups as of now (business groups only while approved) and refuses a line cheaper than that. Guest carts are skipped (they carry no group).
- `src/b2b/quotes.ts`: `POST /admin/b2b/quotes` issues a draft order to an approved buyer's account; `POST /store/b2b/quotes/:id/accept` converts it with Medusa's `convertDraftOrderWorkflow` under a per-quote lock, after checking authority, account status, expiry, PO and that the draft still matches the issued lines. The terms are written on the order before conversion, so an interrupted conversion is recovered on retry.
- `src/modules/marketplace`: vendors (commission rate in basis points), vendor people, and an append-only commission ledger with a unique `(line_item_id, kind, reference)` index. Migration `Migration20261204002109`; link `src/links/vendor-product.ts`.
- `src/marketplace/*`, `src/subscribers/commission-*.ts`, `src/api/vendors/*`, `src/api/admin/marketplace/*`: ownership, vendor-scoped reads and fulfillment, accrual on `order.placed` (checkout and converted quotes), reversal on `order.return_received`, reconciliation at `GET /admin/marketplace/orders/:id/commissions`.

## Commands run (local, Node 24.22.3, PostgreSQL 16)

- `DB_HOST=localhost … jest integration-tests/http/b2b.spec.ts`: 6 passed. A mutation run with the checkout price guard disabled failed the suspended-buyer test, as it should.
- `DB_HOST=localhost … jest integration-tests/http/marketplace.spec.ts`: 2 passed.
- `TEST_TYPE=unit jest` on `b2b-terms.unit.spec.ts` (5) and `marketplace-commission.unit.spec.ts` (5): passed.
- Every unit spec plus the checkout, commerce, identity, stripe-webhook, business-eligibility, b2b and marketplace HTTP suites in one Jest run: 23 suites, 162 tests passed. One earlier run of the same set failed `checkout.spec.ts` with `terminating connection due to administrator command` while a test database was being dropped (an infrastructure error, not an assertion); it passed alone, after `b2b.spec.ts`, and in the full re-run, and did not reproduce.
- Not run locally: `storefront.spec.ts`, `payload-sync.spec.ts` and `merchant-walkthrough.spec.ts` need `packages/commerce` and `packages/payload` dependencies that do not install here (HTTP 403 on a git-hosted package). CI's `medusa` job runs them.
- `tsc --noEmit` (backend) and `eslint` for apps/medusa: clean. The admin and storefront `tsc` projects could not be checked locally: `packages/ui` and `packages/commerce` dependencies do not install here (a git-hosted dependency returns HTTP 403), so CI is the check for those.

Not run: any storefront, native app, browser or device check; any live provider. Nothing was deployed.

## Remaining before ready-for-review

1. Invoices for net-terms orders (document, numbering, due date from `payment_terms`) and their reconciliation with payments.
2. Commission reversal on payment refunds that have no return, and on order cancellation.
3. Vendor sign-in: a vendor token (`actor_type: "vendor"`) is minted only in tests. Issuing it needs an identity decision (Better Auth owns identity), plus CORS for a vendor portal.
4. Screens: storefront business account and quote acceptance (web and native, on `@acme/ui`, Form and DataTable), Medusa Admin widgets for accounts, quotes, vendors and the ledger; with the ux-copy and accessibility reviews.
5. Payload: the inbox quote builder still adds accepted lines to the bag (`packages/payload/src/inbox/quotes.ts`); pointing it at `/admin/b2b/quotes` and `/store/b2b/quotes/:id/accept` for business buyers is not done.
6. Tax terms (tax-exempt accounts) and #123 industry-module gating of these features.
7. Payouts: only after a separately reviewed payment architecture, security and compliance review, sandbox verification and the owner's explicit authorization.
