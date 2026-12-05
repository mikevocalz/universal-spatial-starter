# B2B and marketplace: what is built and verified (2026-12-04)

Evidence for PR #132: what the branch does, what ran, and what this PR leaves out. The finishing pass (second section below) added invoices, commission reversal on cancellation and invite-only vendor sign-in. Screens, the Payload quote builder, tax exemption, refunds without a return and payouts are not in this PR (see "Not in this PR").

Base: `main` merged at `ee985c0`. No other draft branch is stacked: #123 (industry controls), #125 (CRM) and #126 (messaging) are not merged into this branch, and nothing here calls their APIs.

## Acceptance checklist

| Acceptance item | State | Evidence |
| --- | --- | --- |
| Approved buyer receives correct negotiated prices | **Done, verified** on PostgreSQL | `integration-tests/http/b2b.spec.ts` "prices an approved buyer…": the Store API product read, a cart line, a bulk tier (`min_quantity` 10) and a completed checkout at the price-list price |
| Unauthorized customer cannot read or purchase at wholesale price | **Done, verified** | Same spec: anonymous, unrelated and pending-account customers read and buy at retail; after suspension the stale wholesale bag is refused at `/complete` and no order exists; the store API cannot add a group; Medusa Admin's own membership routes and group delete are refused for business groups. A mutation run with the checkout guard removed made that test fail. |
| Quote conversion creates one order at agreed terms | **Done, verified** | `b2b.spec.ts` "converts the quote into one order…": three concurrent accepts plus a repeat give one order (the draft's id), one `replayed: false`; the order carries the quoted lines, `item_subtotal`, payment terms, PO number and approver. Refusals: plain buyer (authority), outsider (404), missing or malformed PO, suspended account, the priced-for buyer leaving the account, price drift after issue, expiry, withdrawal, a draft that is not a business buyer's, a second quote on one draft |
| PO approval and invoices reconcile | **Done, verified** | PO numbers are captured, validated and required per account (`po_required`); only an approver or admin of the account can commit it. Accepting a quote issues one invoice (`INV-000001`, ...) due by the quote's terms; `GET /admin/b2b/invoices` and `GET /store/b2b/invoices` reconcile it against the order's captured and refunded payments (open, overdue, paid) and report an invoice that no longer matches its order. `b2b.spec.ts` "issues one numbered invoice…", `b2b-invoice.unit.spec.ts`. |
| Vendor cannot access another vendor's records | **Done, verified** | `integration-tests/http/marketplace.spec.ts`: products (list and by id), orders (list and by id, other vendors' lines and the customer's email absent), fulfillments of another vendor's or an unowned line (404), commissions; a vendor token gets 401 on `/admin/*`, staff and anonymous tokens get 401 on `/vendors/*`; suspended vendor and unknown vendor person refused. Vendor sign-in is invite-only on Medusa's emailpass provider: "signs a vendor person in…" covers registration granting nothing, a wrong, foreign, reused or expired invite refused alike, and a real sign-in token reaching `/vendors/me` but not `/admin`. |
| Split fulfillment / refund and commission ledger tested | **Fulfillment, returns and cancellation verified; a refund with no return keeps its commission (decision below)** | Each vendor ships only its own lines through `createOrderFulfillmentWorkflow`; the other vendor's line stays unfulfilled. Ledger: accruals on `order.placed` (15% of 400.00 = 60.00; 10% of 299.97 = 30.00, rounded half away from zero), idempotent on redelivery; a received return of 1 of 3 reverses exactly a third once; reconciliation balances, and a tampered entry is reported. `src/__tests__/marketplace-commission.unit.spec.ts` proves partial reversals sum exactly to the accrual. Cancellation (`order.canceled`) reverses what is still accrued, once, and the reconciliation expects it ("reverses the commission still accrued…"). |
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

## Finishing pass (2026-12-04)

- Invoices: `src/modules/b2b/models/b2b-invoice.ts` (unique per quote and per order, sequential number under a lock), `src/b2b/invoice-terms.ts` (due date, numbering, standing), `src/b2b/invoices.ts` (issue on acceptance, including a replayed one; reconcile). Payments are recorded with Medusa's own payment collections, for example `POST /admin/payment-collections` then `/mark-as-paid`; the invoice stores no paid amount of its own.
- Commission on cancellation: `reverseCanceledOrder` in `src/marketplace/ledger.ts`, subscriber `src/subscribers/commission-cancellation.ts`.
- Vendor sign-in: `src/marketplace/vendor-invites.ts`, `POST /vendor-invites/accept`, `authMethodsPerActor.vendor = ["emailpass"]`. Staff get a one-time invite token when they add a vendor person; only its SHA-256 hash is stored and it expires after 7 days. Vendors use Medusa's emailpass like staff do, not Better Auth: Better Auth is the customer identity, and a vendor person is store-side staff of another business.
- Decision: a refund with no return leaves the commission accrued. A refund amount names no line, so it cannot say whose commission to reverse; staff who refund goods take them back through a return, which reverses exactly what came back.
- Migrations: `medusa db:generate b2b marketplace` against a migrated PostgreSQL 18 database produced `Migration20261204201622` (the `b2b_invoice` table) and `Migration20261204201623` (vendor admin `auth_identity_id`, `invite_token_hash`, `invite_expires_at`).
- After merging main (#123, #124, #127, #131, #152): the B2B price entitlement check runs first in the single `completeCartWorkflow` validate handler, `src/workflows/hooks/checkout-guards.ts`, beside local delivery, stock, digital, ticket, white-glove and store-credit checks; `white-glove-guard.ts` is gone. `pnpm typecheck` (backend, admin and storefront projects) and `pnpm lint` in apps/medusa: clean. `b2b.spec.ts` and `marketplace.spec.ts` on PostgreSQL 18: 2 suites, 11 tests passed.

## Not in this PR

1. Dedicated Medusa Admin screens for business account management, vendors and the ledger, and a vendor portal. The read-only wholesale invoice register does not send, edit or collect invoices. Wholesale quote history is in the read-only register below; issue and withdrawal stay on the existing draft-order widget.
2. Pointing the Payload inbox quote builder (`packages/payload/src/inbox/quotes.ts`) at `/admin/b2b/quotes`.
3. Tax-exempt accounts: they need exemption certificates handled by the tax provider (Stripe Tax), which is an account-side setup this PR cannot verify.
4. Industry-module gating (#123) of these routes.
5. Payouts: only after a separately reviewed payment architecture, security and compliance review, sandbox verification and the owner's explicit authorization. Nothing in this PR moves money.

## Customer Account: quotes, PO and invoices

The authenticated Account screen now lazy-loads an account-scoped Business purchases section on web and native. Only a Medusa account member sees quotes; the existing account role determines whether the acceptance control is offered, while the server still enforces all authority and order rules. An approver can review the stored lines, subtotal and terms, provide a purchase-order reference, explicitly place the order, and see the resulting invoice. An expired quote has a server-enforced recovery-only action, so clicking “Check existing order” cannot place an order even if the device clock differs. New quotes snapshot the line title; older ones can still show quantity and unit price without inventing a title. Invoice amounts and standing come from Medusa.

The work adds authenticated client and native-render regression tests and extends Medusa's PostgreSQL HTTP suite. Local isolated runs passed commerce transport (9/9), quote terms (5/5), the full B2B HTTP suite on disposable PostgreSQL 16 (8/8), and the Medusa backend typecheck. A synthetic component harness exercised nonmember visibility, buyer-only review, invalid and valid PO submission, and recovery-only retry. Hosted and device results must be checked on the exact final commit. No live service, orders or payouts were used.

## Staff: issue and withdraw on the existing draft-order detail

The Medusa Admin draft detail's `draft_order.details.after` widget reads `GET /admin/b2b/quote-drafts/:id` through the existing dashboard SDK. An authenticated Medusa user can issue a ready draft on the buyer account's default or selected terms, with an expiry. Existing issue and withdrawal handlers are the only write paths. The widget re-reads the persisted quote after both actions and never prices, charges, edits the draft lines or places an order. Withdrawal requires an explicit second press and the quote lock now also refuses a converted order whose quote bookkeeping has not finished.

On disposable local PostgreSQL 16, the B2B HTTP suite passed 9/9: anonymous and Store customer callers cannot read the staff preview or write through staff routes; staff issue an actual draft, re-read the stored terms and identity, the Store buyer sees it, staff withdraw and re-read it, and late withdrawal cannot block interrupted-order recovery. Backend typecheck passed. A component fixture exercised the supported widget zone, required input, issue/re-read and explicit withdrawal/re-read. Hosted build and interactive browser UI were not claimed. No live data or provider credentials were used.


## Staff: wholesale quote register

The Medusa Admin sidebar's **Wholesale quotes** page lists 25 quote summaries per page. Filter all, issued/expired, accepted or withdrawn; each row opens its existing draft or completed order. This page neither authors nor mutates quotes. The existing draft widget remains the only staff issue/withdraw UI.

`GET /admin/b2b/quote-register` requires a Medusa staff session, validates filters and page offsets, applies a deterministic order, and sends `Cache-Control: no-store`. It exposes only the fields in the table, not customer or creator IDs, PO values, full quote lines or hidden financial metadata. It neither calls providers nor touches payouts. Hosted dashboard mounting is a separate verification gate.

Verification: the full mounted B2B HTTP suite passed 10/10 on disposable PostgreSQL 16.16, including anonymous/customer denial, invalid filter refusal, non-overlapping pages, state/account filters, and private-field exclusion. A local Chromium fixture rendered the actual dashboard page and shared components with synthetic transport, covering error/retry, status filter and pagination, draft/order links, response races, and empty state.


## Staff: wholesale invoice register

The Medusa Admin sidebar's **Wholesale invoices** page reads invoice amount, net paid and current balance from the existing order/payment reconciliation. It uses the shared semantic table, 25-row pages, and canonical Medusa order links to investigate discrepancies. Paid, overdue and open remain derived from the stored order. When the original order is unavailable, the register shows **Needs review**, hides the order link and does not guess a paid amount or balance.

The staff-only no-store route returns invoice summaries, not PO numbers, customer IDs, individual payment records or raw discrepancy details. Reconciliation batches its existing order-and-payment graph reads rather than reading orders sequentially. No invoice email, payment collection, refund, transfer, migration or provider action is added.

Verification: mounted Medusa's full B2B suite on disposable PostgreSQL 16.16 passed 10/10, including staff-only access, no-store and reduced projection, paid and changed-order variance, stable 25-row paging, and unavailable-order handling. Local Chromium exercised the actual shared page with synthetic transport and validated retry, order navigation, amounts, pagination and omission of missing-order payment information. Medusa backend, admin and storefront typechecks passed. Hosted dashboard mounting is not yet claimed.

## Vendor: read-only statement data

An invited vendor can use `GET /vendors/statement?start=2026-12-01&end=2027-01-01&offset=0` with their own Medusa vendor bearer token. Dates are UTC, inclusive start/exclusive end, and the range is limited to 93 days. The fixed page size is 25. Period totals cover the entire period independently of the page. Entries sort by posted time and ledger ID; a still-open period can change if new ledger entries post.

One PostgreSQL statement verifies the persisted membership and redeemed identity, refuses suspended or removed vendor access, and reads only that organization's ledger in the same snapshot. A caller cannot provide a vendor ID. Accruals and reversals are included without netting currencies together. Amounts are exact two-decimal strings in the ledger currencies' major units; the existing ledger assumes two-decimal currencies. These are accounting ledger totals, not a payable or bank balance. No payout, balance estimate, provider call, customer details or internal return reference is shown. A customer-facing vendor portal UI remains a separate item.

Verification: all 6 mounted marketplace HTTP tests passed on disposable PostgreSQL 16.16. The new statement test redeemed and signed in two real vendor identities, denied staff, strangers, unredeemed or mismatched identity, removed membership and suspended vendor, verified exclusive upper dates, whole-period totals across pages, signed reversals, decimal accuracy and currency isolation. Backend typecheck and focused lint passed.
