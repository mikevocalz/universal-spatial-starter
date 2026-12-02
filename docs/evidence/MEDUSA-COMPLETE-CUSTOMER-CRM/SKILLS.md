# Complete CRM and customer management

Status: implementation draft; **not implemented by this commit**. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #80, #96; merged foundations must not be treated as completion.

## Implementation scope
Extend existing Payload Users, Conversations, Quotes and ConsultationSlots, not a second customer identity. Provide customer profile/detail, searchable lists, segmentation, communication preferences, location context, order/return history from Medusa, appointments, assigned advisors, activity and notes with scoped permissions. Link via immutable IDs; no duplicating authoritative prices or orders. Use shared Form, DataTable, semantic UI and native adapters.

## Acceptance
Create a customer, place a Medusa test order and see it in the correct CRM profile; verify quotes and booking history, filtering, consent, export permissions, deletion/retention and cross-account isolation. Verify actual admin and mobile routes.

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
