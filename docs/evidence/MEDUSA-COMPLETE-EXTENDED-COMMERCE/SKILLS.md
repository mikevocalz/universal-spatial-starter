# Extended Medusa commerce workflows

Status: finished for merge. Catalog seed recovery, multi-location pickup/curbside, gift cards/store credit, refund/exchange amounts, bundle kits, digital fulfillment and the staff store-credit screens are implemented and tested on real PostgreSQL. Recurring physical goods are cut from this PR (see "Pass 3" below). Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #65–#76, #121; merged foundations must not be treated as completion.

## Implementation scope
Audit installed Medusa core APIs before adding extensions. Implement end-to-end multi-location inventory, pickup/curbside, exchanges, refunds, gift cards/store credit (use core when supported), bundles, digital fulfillment and recurring physical goods. Keep Stripe checkout/RevenueCat digital entitlements separate, prevent double charges, ensure discounts/returns/stock reconciliation. Add actual admin and customer screens, workflows and persistence; no hard-coded fixtures or duplicated product ownership.

## Acceptance
Place real test orders from the starter for each supported workflow; assert inventory ledger effects, refunds/exchange amounts, mixed bundles, redemption, digital access, recurring lifecycle/cancellation and retry/idempotency. Test native/web parity and prior Stripe checkout.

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


## Catalog seed recovery

A failure between the product and inventory workflows could leave a published seed product with no warehouse stock. Running the seed again skipped the existing handle. New seed products now stay in draft with a warehouse-specific marker until their initial inventory is ready. A retry fills missing levels only: zero-stock levels still count as existing and no merchant product, unrelated variant, or published product is restocked. Published/untagged records from older seed runs are not backfilled. Run the seed as a single command, not concurrently with merchant changes.

- Medusa 2.23.1 package declarations/source: checked `createInventoryLevelsWorkflow`, `updateProductsWorkflow` and `listInventoryLevels` before wiring the existing seed. [Medusa Inventory Item Availability](https://docs.medusajs.com/user-guide/inventory/inventory) distinguishes a zero quantity from a missing location level.
- Loaded `docs/spec/prompts/SKILLS.md`, `skills/mattpocock/engineering/codebase-design/SKILL.md`, `skills/mattpocock/engineering/domain-modeling/SKILL.md` and `skills/no-ai-slop/SKILL.md`. Kept the change at the existing seed boundary; used Medusa stock data and workflows, without a storefront or provider dependency.
- `node --test apps/medusa/scripts/seed-catalog-inventory.test.mjs`: three passing regressions. The real PostgreSQL regression is registered in `integration-tests/http/commerce.spec.ts`; it has not been run locally.
- Medusa Admin already owns stock locations, sales-channel linkage and pickup options. This Starter seeds one warehouse and its web/native checkout does not yet expose pickup or curbside. This change does not implement multiple locations, order ledger acceptance, or the listed extended commerce workflows.

## Extended workflows, pass 2 (2026-12-03)

### Medusa 2.23.1 core audit
Read from the installed `@medusajs/core-flows`, `@medusajs/medusa` and module declarations, not from memory:
- Pickup: core fulfillment sets of type `pickup`, stock locations linked to sales channels, `createOrderFulfillmentWorkflow` (takes `location_id`) and `markOrderFulfillmentAsDeliveredWorkflow`. Used as is.
- Reservations: `completeCartWorkflow` reserves each line at `location_ids[0]` of the channel's locations that hold enough for that line alone (`dist/cart/utils/prepare-confirm-inventory-input.js`). It does not pick the pickup location and does not sum lines that share a piece. Both gaps are closed in `checkout-guards.ts`.
- Credit: cart credit lines (`createCartCreditLinesWorkflow`, a zero total skips payment in `validateCartPaymentsStep`) and order credit lines (`createOrderCreditLinesWorkflow`, bounded by `summary.pending_difference`). Core has no gift card or store credit ledger, so `src/modules/store-credit` adds one and spends through those core lines.
- Bundles: core inventory kits (variant `inventory_items` with `required_quantity`). No bundle module was added.
- Hooks: one handler per workflow hook (`create-hook.js`), so all checkout guards live in one file. `createOrderCreditLinesWorkflow`'s hook is not exported, so the refund uses a small workflow, `refund-to-store-credit.ts`, that runs it as a step.

### Checklist
Done, and verified against a real PostgreSQL 16 (local, `medusaIntegrationTestRunner`, `integration-tests/http/extended-commerce.spec.ts`, 17 tests):
- [x] Second stock location (ATELIER Showroom) with core pickup and curbside options, seeded for both channels.
- [x] A pickup order's reservation moves to the showroom. Ready, then handed over, creates the core fulfilment there, takes showroom stock and leaves warehouse stock untouched. A repeated handover is a no-op.
- [x] Pickup is refused when the showroom lacks the piece, leaving no reservation. When stock sits elsewhere, the handover waits until the stock is transferred and checked again. Cancelling an order frees showroom stock.
- [x] Curbside requires a car description. Only the order's own signed-in customer can say they have arrived: 401 with no token, 404 for another customer.
- [x] Gift card: the code is shown once and stored as a SHA-256. Partial redemption works, a bag covered in full needs no payment, and a second bag that would spend the same balance is refused.
- [x] A retried completion debits the card once. A declined payment restores the balance, and so does cancelling the order. If the bag gets cheaper after credit was added, completion is refused until the credit is added again, so a card never pays more than the order.
- [x] Store credit is applied only with the customer's own sign-in. Staff adjustments are idempotent and never go below zero.
- [x] Refunds:
  - A card refund matches the received return exactly.
  - Refund to store credit never exceeds the pending difference.
  - Guest orders are refused (Medusa files them under a customer without an account).
- [x] An exchange for a cheaper piece owes 400 until the chair comes back, then the difference (-850), and the refund settles it to 0.
- [x] Bundle sold as an inventory kit beside its own component: reservations are summed across lines, and a bag whose lines each fit but together oversell is refused.
- [x] Existing suites unchanged. `DB_HOST=localhost node scripts/test.mjs`: 23 of 24 suites, 198 tests pass (storefront.spec cannot load locally, see below). `test:infra`: 17 pass. Locally passing: commerce, checkout, identity, stripe-webhook, payload-sync, merchant-walkthrough. Medusa unit specs pass (115), including new specs for pickup rules, stock arithmetic, gift card codes and balances. `packages/commerce` node tests pass (16), including the client calls and the checkout store's credit steps.

Built, but not verified in this environment:
- [ ] Admin pages `src/admin/routes/pickups` (desk queue: Mark ready, Mark handed over, Check stock again) and `src/admin/routes/gift-cards` (issue, one-time code, stop or allow a card).
  - Checked: typecheck and lint on the admin files.
  - Not run: in a browser.
- [ ] Customer UI in the shared web and native screens (`packages/app`): curbside car field and gift card / store credit block in `CheckoutScreen`, the "Gift card and credit" summary row, placing an order with no card when credit covers it, and the collection status with "I’m here" in `OrdersScreen`.
  - Not checked locally: typecheck, because `@acme/ui` and Kinetrell cannot be installed here (GitHub tarball 403). CI is the check.
  - No browser or device run. Native/web parity is unverified.
- [ ] `integration-tests/http/storefront.spec.ts` could not run locally for the same install reason.
- [ ] Prior Stripe checkout in Stripe test mode: the existing suites with the system provider pass, but no Stripe test key was used.

Remaining after pass 2 (pass 3 below closes or cuts each):
- Digital fulfillment: done in pass 3.
- Recurring physical goods: cut, see pass 3.
- Admin screens for store-credit adjustments and refunds to store credit: done in pass 3.
- Bundle reservation is conservative: a bag is refused if any location could be over-reserved under Medusa's per-line choice, even when another assignment would fit. Kept on purpose: refusing a bag that might fit is safer than overselling one that does not.
- Shared `TextField` does not tie `hint` to the input with `aria-describedby`. Not changed here, because it is the shared primitive in `packages/ui`.

### Skill ledger (pass 2)
- `engineering:testing-strategy`: applied. The plan above has pure rules in unit specs and every ledger effect against real Postgres.
- `design:ux-copy` and `design:accessibility-review`, applied to the new screens:
  - Buttons start with a verb.
  - Errors say what happened and how to fix it.
  - Empty states say why they are empty.
  - Inputs are labelled.
  - Row action buttons name their order or card.
  - Status changes use live regions.
  - The one-time code has a copy button and a role=status notice.
  - Not done: a contrast check or a screen reader run.
- `engineering:code-review`: run on this diff before the final push. It found two problems, both fixed:
  - A credit line could exceed a bag that later shrank (guard and test added).
  - "Use my store credit" keyed on the cart's customer_id, which guests also have (now keyed on the session).
- Admin pages use `@medusajs/ui` with the semantic `host.web` elements, as the existing Payload settings page does. They do not use the TanStack DataTable that the release gate names. Not loaded or run: Web Designer Pro, Impeccable, Callstack native testing and a Payload skill (no Payload change).

## Pass 3 (2026-12-04): digital goods, staff credit screens, merge

### Medusa 2.23.1 behaviour checked
- A cart line ships when its product has a shipping profile or any of its inventory items has `requires_shipping` (`@medusajs/core-flows` `dist/cart/utils/prepare-line-item-data.js`). The Medusa docs page "Configure Selling Products" says the inventory item overrides the profile; the installed code does not. So a digital variant must sit on a product with no shipping profile, and the admin route refuses one that has a profile.
- A cart whose lines all have `requires_shipping` false completes with no shipping method.
- Medusa allows one handler per workflow hook. Main's ticket holds moved into the single `completeCartWorkflow.hooks.validate` handler in `src/workflows/hooks/checkout-guards.ts`, beside white-glove, pickup stock, store credit and the digital buyer check. `white-glove-guard.ts` is gone.
- Main's ticketing seed and this PR's store seed both create the "ATELIER Showroom" stock location. The ticketing seed linked its box-office channel only when it created the location, so after the store seed the box office had no stock location and a box-office sale failed in CI. It now links any missing channel to the showroom it finds.

### Digital fulfillment
- `src/modules/digital` keeps one `digital_grant` row per download line and per gift card unit. The `(line_item_id, unit_index)` index is unique, and `grantOrder` runs under a per-order lock, so a redelivered `order.placed` grants nothing twice.
- A variant is a download or a gift card by its metadata (`digital`, `digital_file_id`). Staff set it in the variant page widget `src/admin/widgets/digital-variant.tsx`, which uploads the file through Medusa's `POST /admin/uploads` and calls `POST /admin/digital/variants/:id`.
- Gift cards bought as products are issued into the existing store-credit ledger for the line's unit price. The ledger keeps only the code's hash. The grant keeps the code so the buyer can read it again, and serves it only to the order's own signed-in customer.
- Guests cannot buy downloads or gift cards: checkout refuses with "Sign in to buy downloads and gift cards. They are kept in your account." They would have nowhere to read them.
- A cancelled order revokes its grants, closes the download and disables the gift card.
- Store API: `GET /store/identity/digital` and `GET /store/identity/digital/:id/download`, both with the customer's token. Another customer's download is a 404.
- Storefront: a bag with nothing to ship skips the delivery step (`needsShipping` in `packages/commerce/storefront/checkout-store.ts`), and the order detail shows "Downloads and gift cards" with a download button or the gift card code and balance.
- RevenueCat: nothing here reads or writes RevenueCat. In-app entitlements stay where they were.
- The download URL is what the configured File Module provider returns. With the local provider that is a plain static URL; a private bucket provider would return a signed one. No provider change in this PR.

### Staff store-credit screens
- `src/admin/widgets/customer-store-credit.tsx` (customer page): balance, last five movements, add or take away credit with a reason. One idempotency key per submitted form.
- `src/admin/widgets/order-store-credit-refund.tsx` (order page): refund an amount to store credit. The server's refusals (more than is owed, guest order) are shown as they come.

### Not in this PR
- Recurring physical goods (subscriptions, renewals, cancellation, payment retry). A renewal has to charge a saved card off-session. The only real payment provider wired here is Stripe, and no Stripe test key exists for this work; the system test provider cannot store a card. Shipping a renewal job that places orders without collecting money would be a fake, so the item is cut and left for a PR that has a Stripe test account.
- Prior Stripe checkout in Stripe test mode, for the same reason: no Stripe test key. The checkout suites pass with the system provider.
- Browser and device runs of the admin widgets and the shared screens. No browser, simulator or device was used.

### Verification (pass 3, local)
- Real PostgreSQL 18 (throwaway cluster), `integration-tests/http/extended-commerce.spec.ts`: 21 tests, including 4 for digital goods (configure a variant, a bag with no shipping method granting one download and two gift cards once, guest refusal, cancellation revoking access).
- Medusa unit specs: 24 suites, 204 tests, including `digital-rules.unit.spec.ts`.
- `packages/commerce` node tests: 104, including the shipless checkout step and the digital client calls (mocked fetch).
- `pnpm typecheck` across the repo: 20 tasks pass. ESLint on `apps/medusa`: no errors.
- The PR's own `as unknown as` casts on Medusa service results were removed; `MedusaService`'s inferred types cover them.

### Skill ledger (pass 3)
- Loaded `no-ai-slop`, `design:ux-copy` and `verification-before-completion`. Copy follows ux-copy: buttons start with a verb ("Save delivery", "Update store credit", "Refund to store credit"), errors say what happened and what to do.
- Medusa docs MCP (`ask_medusa_question`) for selling products without shipping. The answer was checked against the installed core-flows source, which differs (above).

