# Restaurant commerce, kitchen display and pickup

Status: implementation draft; **not implemented by this commit**. Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96 and #98; merged foundations must not be treated as completion.

## Implementation scope
Extend existing Medusa product/catalog/order modules for menus, modifiers with validation and pricing, stock/availability, timed preparation, dine-in/takeout/pickup/curbside and delivery, grocery substitutions and weighted goods where applicable. Build restaurant customer menu/cart and actual staff kitchen display with location-scoped order queues, accept/prepare/ready/handoff transitions and timestamps; connect POS and delivery lanes without coupling. Apply industry configuration #123, messaging #126, shared UI, and native controls. No duplicate authoritative orders.

## Acceptance
Place restaurant test order with required/optional modifiers, check exact totals and inventory, kitchen receives once, staff progresses valid states, customer sees status and notification, pickup/delivery fulfillment completes, rejected items and cancellation/refund work. Exercise two locations, concurrent updates, offline/retry recovery, accessible web/native screens and feature-off behavior.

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
