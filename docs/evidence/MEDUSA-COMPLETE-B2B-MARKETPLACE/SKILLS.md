# B2B wholesale and marketplace workflows

Status: implementation draft; **not implemented by this commit**. Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96 and #80 quotes; merged foundations must not be treated as completion.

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
- Installed Payload skill, provider docs, Web Designer Pro, Impeccable and runtime/device validation: pending implementation, not claimed loaded or run.
