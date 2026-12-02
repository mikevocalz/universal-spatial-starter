# B2B wholesale and marketplace workflows

Status: implementation draft; **only the buyer-approval lookup is wired**. Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96 and #80 quotes; merged foundations must not be treated as completion.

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

Use this response to explain eligibility, not to authorize checkout. No negotiated pricing, quote conversion, purchase orders, invoices, marketplace isolation or disbursements are included. The current Payload quote workflow still adds accepted lines to an ordinary Medusa cart; it does not lock quoted prices or convert a draft to an order. Leave the draft open until the remaining acceptance gates pass.

Implementation references: [Medusa protected routes](https://docs.medusajs.com/learn/fundamentals/api-routes/protected-routes), [Medusa B2B recipe](https://docs.medusajs.com/resources/recipes/b2b), and [Customer Module group relations](https://docs.medusajs.com/resources/references/customer/listCustomers). The mounted route uses the installed Medusa 2.23.1 customer-service contract. The branch checkout retains the existing environment, identity and PostgreSQL harness.

Verification: the final route passed the registered Medusa HTTP integration test on disposable local PostgreSQL 19.0. The test checks the disabled default, anonymous refusal, approved and unapproved customers, immediate membership removal, and the no-store response. Medusa backend compilation, backend TypeScript and focused lint passed on the final source. The adjacent identity/checkout run passed 29 tests across three suites just before the final query was narrowed to select only the customer ID. This does not verify a storefront, native app, live provider or production release.
