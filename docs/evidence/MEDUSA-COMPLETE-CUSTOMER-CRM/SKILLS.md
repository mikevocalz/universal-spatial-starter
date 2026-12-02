# Complete CRM and customer management

Status: implementation draft; scoped customer summary endpoint implemented. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #80, #96; merged foundations must not be treated as completion.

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

## Customer summary endpoint

`GET /payload-api/users/:id/crm-summary` reads an existing customer profile by
Payload user ID. The signed-in customer and admins can read it. Other staff
roles cannot use this route, including an advisor on one of the customer's
records. The route does not replace an advisor's normal Inbox permissions.

The response contains the display name, a commerce-link boolean, and up to 20
recent quotes and appointments, each with a separate `hasMore` indicator.
Quote prices, notes, contact details, Medusa IDs, and video credentials are not
returned. Only appointments with a current customer association appear. All
queries preserve Payload access controls. The response is private and must
not be cached.

- `codebase-design` · `skills/mattpocock/engineering/codebase-design/SKILL.md` · the summary is registered on `Users`; it reuses the existing history collections instead of copying records.
- `domain-modeling` · `skills/mattpocock/engineering/domain-modeling/SKILL.md` · the link boolean is not an order or an alternate identity. Medusa remains the owner of commerce.
- `payload` · `packages/payload/node_modules/payload/skills/payload/SKILL.md` and `reference/ACCESS-CONTROL.md` · scope by exact customer and run Local API queries with `overrideAccess: false`. The PostgreSQL fixture exercises the real mounted endpoint using Better Auth sessions.
- `no-ai-slop` · `skills/no-ai-slop/SKILL.md` · checked the contract against what the route returns.
- No UI/provisioning, Medusa provider, or device integration was changed. This does not add order or return history, CRM search/segments, consent editing, export, deletion/retention, advisor CRM access, or a web/native CRM screen. It does not partition a shared database.
