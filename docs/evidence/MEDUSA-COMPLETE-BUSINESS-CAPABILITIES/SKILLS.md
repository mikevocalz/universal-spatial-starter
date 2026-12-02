# Modular business capabilities and industry templates

Status: implementation draft; the consultation access slice is implemented. The release scope is still open. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96; merged foundations must not be treated as completion.

## Implementation scope
Feature registry and business configuration in existing Payload config and shared app navigation. Scope capability evaluation on server to the owning business and deployment; deny disabled routes and writes, not just hidden menu items. Add migrations, provisioning/seed paths and theme/schema configuration; preserve ATELIER as furniture demo. Cover restaurant, furniture, apparel, grocery, education, services, wholesale and digital stores; optional modules may be independently enabled subject to prerequisites.

## Acceptance
Provision two distinctly configured businesses; prove API and navigation isolation and enabled/disabled route behavior on web and native. Existing furniture checkout stays green; no cross-business data leakage. Document setup and operational recovery.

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

## Deployment profile and consultation access

- `codebase-design` · `skills/mattpocock/engineering/codebase-design/SKILL.md` · `readDeploymentBusiness` supplies the same startup policy to the capability endpoint and existing consultation collection.
- `domain-modeling` · `skills/mattpocock/engineering/domain-modeling/SKILL.md` · recorded the distinction between a deployment's business profile and database-level tenant isolation in `docs/ENVIRONMENT.md`.
- `payload` · `packages/payload/node_modules/payload/skills/payload/SKILL.md` (pinned 4.0.0-beta.12; initially inspected from its tarball) · exercised the built configuration, including Payload’s base-access wrapper and five custom handlers. The collection schema is unchanged.
- Medusa official documentation · [Publishable API Keys with Sales Channels](https://docs.medusajs.com/resources/commerce-modules/sales-channel/publishable-api-keys) · sales channel scope is not a shared-database tenant isolation boundary; no provider or Medusa module was added.
- `expo-ui` · `skills/expo/expo-ui/SKILL.md` · loaded before checking the shared navigation seams. No native or web UI was changed in this slice.
- `no-ai-slop` · `skills/no-ai-slop/SKILL.md` · reviewed the operator notes for accurate configuration, limitations, and recovery. No simulator, browser, or UI-design skill validation claimed.

Verification: Payload package lint and typecheck passed. Four focused tests verify the default furniture preset, a separate restaurant profile, invalid configuration, and denial of all registered consultation operations on a disabled deployment. The latter runs the built Payload configuration without a database or external provider. Provisioning, database isolation, enabled-path end-to-end behavior, and web/native navigation remain unmet release gates.
