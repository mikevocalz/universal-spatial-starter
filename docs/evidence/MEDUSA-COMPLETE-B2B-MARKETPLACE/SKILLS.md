# B2B wholesale and marketplace workflows

Status: **business accounts, negotiated pricing, quote-to-order, invoices, vendor isolation and sign-in, and the commission ledger are wired and tested on PostgreSQL; full admin and vendor screens, the Payload quote builder, tax exemption and every payout gate are not in this PR** ([EVIDENCE.md](EVIDENCE.md) has the checklist). Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96 and #80 quotes; merged foundations must not be treated as completion.

## Implementation scope
Extend Medusa core customer groups/price lists and existing Payload quotes/CRM for approved business accounts, buyer roles, purchase orders, negotiated pricing, tax/payment terms, minimum quantities, bulk ordering, quote acceptance and invoices with appropriate authority. Marketplace vendor ownership/permissions, scoped catalog/order/fulfillment and commissions with audited reconciliation. Vendor payouts only after a separate reviewed payment architecture and explicit authorization; no real disbursements. Use industry module controls #123 and shared tables/forms.

## Acceptance
Approved buyer receives correct negotiated prices, unauthorized customer cannot read or purchase at wholesale price, quote conversion creates one order at agreed terms, PO approval and invoices reconcile, vendor cannot access another vendor's records, split fulfillment/refund and commission ledger tested. Marketplace payment release requires separate security, compliance and sandbox gates; no production payouts.

## Non-negotiable release gates
- This draft is an implementation contract, not a delivered feature. No merge on documentation, helper-only, mocks-only, or unregistered code. Replace this scope with actual production call sites, schemas/migrations, registered workflows, screens and reproducible evidence.
- Read AGENTS.md and docs/spec/prompts/SKILLS.md before editing; maintain lane skill ledger with exact loaded paths and outputs. Use existing @acme/ui and @acme/ui/html (no raw app HTML), native Expo UI, Form and TanStack DataTable; no second UI system. Preserve foldable right rail / left drawer, accessible keyboard and screen-reader flows. Use Web Designer Pro, Impeccable and Callstack native testing when available; explicitly record unavailable skills. Read installed Payload skill for Payload changes and official Medusa version-specific documentation before choosing providers/modules.
- Payload owns CMS/CRM, Medusa owns commerce, Better Auth owns identity. Existing PostgreSQL-only runtime (ADR 0013); no Redis service. Reuse current package catalog, migrations, auth, observability and test harness. No secrets, real charges, production sends or deploys.
- Require unit, real PostgreSQL integration, typecheck, lint, build, checkout/identity regression and relevant browser/native acceptance. No continue-on-error, skipped gates or invented evidence. Verify main compatibility and resolve review threads before ready-for-review.

## Skill ledger — scope authoring only
- Read `skills/mattpocock/engineering/codebase-design/SKILL.md` for seams and real callers; scope above names ownership and acceptance through interfaces.
- Read `skills/mattpocock/engineering/domain-modeling/SKILL.md` for authority and domain constraints; scope names distinct business concepts and invariants. No glossary changes yet.
- Read `skills/expo/expo-ui/SKILL.md` and canonical `docs/spec/prompts/SKILLS.md` for shared/native design requirements. No UI changes yet.
- Web Designer Pro, Impeccable and runtime/device validation: pending for the storefront. This slice adds no UI or Payload code.


## First slice: buyer approval

`GET /store/identity/business` checks the signed-in Medusa customer's own membership in the customer group configured by `MEDUSA_WHOLESALE_APPROVAL_GROUP_ID`. Without a configured group it returns `{ enabled: false, approved: false }`. An enabled lookup returns only `{ enabled, approved }` with `Cache-Control: no-store`. The server does not accept a customer or group ID from the caller. Group assignments stay in Medusa Admin. No new identity, account registration, or vendor scope is introduced.

Use this response to explain eligibility, not to authorize checkout. Since the second slice the approval group is kept in step with approved business accounts (below), and it is still not the checkout authority: Medusa's price lists and the checkout guard are.

Implementation references: [Medusa protected routes](https://docs.medusajs.com/learn/fundamentals/api-routes/protected-routes), [Medusa B2B recipe](https://docs.medusajs.com/resources/recipes/b2b), and [Customer Module group relations](https://docs.medusajs.com/resources/references/customer/listCustomers). The mounted route uses the installed Medusa 2.23.1 customer-service contract. The branch checkout retains the existing environment, identity and PostgreSQL harness.

Verification: the final route passed the registered Medusa HTTP integration test on disposable local PostgreSQL 19.0. The test checks the disabled default, anonymous refusal, approved and unapproved customers, immediate membership removal, and the no-store response. Medusa backend compilation, backend TypeScript and focused lint passed on the final source. The adjacent identity/checkout run passed 29 tests across three suites just before the final query was narrowed to select only the customer ID. This does not verify a storefront, native app, live provider or production release.


## Second slice: business accounts, quotes, vendors, commissions (2026-12-04)

Built on Medusa core customer groups, price lists, draft orders, `convertDraftOrderWorkflow`, `createOrderFulfillmentWorkflow`, the Locking Module and module links; no parallel pricing or order system. Details, the acceptance checklist and the commands run are in [EVIDENCE.md](EVIDENCE.md).

- Business accounts (`src/modules/b2b`, `src/b2b`): an approved account's buyers, and only they, are in its customer group and the approval group, so its price lists (including `min_quantity` bulk tiers) reach no one else. Medusa Admin's own membership routes are refused for those groups (`src/api/b2b-guards.ts`), and checkout re-prices a signed-in customer's bag so a suspended buyer cannot pay a stale wholesale price (`src/b2b/price-guard.ts`).
- Quotes: `POST /admin/b2b/quotes` records a draft order's agreed lines and terms; `POST /store/b2b/quotes/:id/accept` (approver or admin, PO number when the account requires one) converts it once under a per-quote lock.
- Marketplace (`src/modules/marketplace`, `src/marketplace`, `/vendors/*`): vendor-owned products, vendor-scoped orders and split fulfillment, and an append-only commission ledger (accrual on `order.placed`, reversal on received returns, reconciliation). **No payouts of any kind.**

Skill ledger for this slice: `engineering:testing-strategy` (Skill tool) before the tests, giving the plan of unit specs for the arithmetic and PostgreSQL integration specs for every security boundary; `engineering:code-review` (Skill tool) on the diff before the final push. No UI or Payload code changed, so the Payload, Expo UI, ux-copy, accessibility, Web Designer Pro and Impeccable skills were not needed for this slice and remain required for the screens. Medusa references used: [B2B recipe](https://docs.medusajs.com/resources/recipes/b2b), [marketplace recipe](https://docs.medusajs.com/resources/recipes/marketplace/examples/vendors), [module links](https://docs.medusajs.com/learn/fundamentals/module-links), [workflow hooks](https://docs.medusajs.com/learn/fundamentals/workflows/workflow-hooks), and the installed `@medusajs/core-flows` 2.23.1 sources cited in the code comments.

## Customer account screen notes

Read the repository AGENTS.md, the line-level quote rules in Medusa, and the vendored Expo UI and Impeccable guidance before extending the shared Account screen. Used the existing account section, TextField, status and button primitives, native render harness and Better Auth → Medusa session exchange. No new component system, provider, payment route or navigation shell. The referenced docs/spec/prompts/SKILLS.md was not present at this branch head. Physical devices and the full Web Designer Pro pass were not run.

## Staff draft detail

Verified the Medusa 2.23.1 installed `@medusajs/admin-shared` injection-zone contract and used the dashboard's existing SDK, semantic HTML kit and shared TanStack form. The draft order remains the only record where staff price the lines. Read the vendored Impeccable craft floor and followed the neighboring admin widget and existing form patterns. No Payload work or independent authentication system was added.
