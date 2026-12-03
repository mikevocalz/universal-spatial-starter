# Modular business capabilities and industry templates

Status: implementation draft. The capability registry, server gates, route guards, database claim and docs are implemented (see the implementation ledger below). Release gates that need devices, browsers or a second live stack are still open. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96; merged foundations must not be treated as completion.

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
- Read `internal/skills/mattpocock/engineering/codebase-design/SKILL.md` for seams and real callers; scope above names ownership and acceptance through interfaces.
- Read `internal/skills/mattpocock/engineering/domain-modeling/SKILL.md` for authority and domain constraints; scope names distinct business concepts and invariants. No glossary changes yet.
- Read `internal/skills/expo/expo-ui/SKILL.md` and canonical `docs/spec/prompts/SKILLS.md` for shared/native design requirements. No UI changes yet.
- Installed Payload skill, provider docs, Web Designer Pro, Impeccable and runtime/device validation: pending implementation, not claimed loaded or run.

## Implementation ledger (this pass)

Skills and sources read for this pass:

- `codebase-design` · `internal/skills/mattpocock/engineering/codebase-design/SKILL.md` · one deep module: `resolveBusinessProfile(settings)` in `packages/app/business/capabilities.ts` (imports nothing) is the only way a profile is made; Payload, Next, Metro and the navigation registry call it instead of reading flags themselves. Dependencies are passed in (`claimDeployment(store, business, now)`), so the claim is tested with an in-memory store and with Postgres.
- `domain-modeling` · `internal/skills/mattpocock/engineering/domain-modeling/SKILL.md` · business = deployment, module, industry template and prerequisite are the terms used in code and in `docs/BUSINESS-PROFILES.md`.
- `expo-router` · `internal/skills/expo/expo-router/SKILL.md`, plus the published `expo-router` 58.0.34 type declarations for `NativeTabs.Trigger hidden` and `Stack.Protected guard` (read from the npm tarball, since the local install is blocked).
- `payload` · the `skills/payload/SKILL.md`, `ACCESS-CONTROL` and `ENDPOINTS` references inside the published `payload` 4.0.0-beta.12 npm tarball · Local API defaults to `overrideAccess: false`; `payload.kv` is the KV store already migrated as `payload_kv`, so no new migration was needed.
- `no-ai-slop` · `internal/skills/no-ai-slop/SKILL.md` · edited the operator doc and error messages.
- `engineering:code-review` run on the diff before pushing; it found an empty footer heading for businesses with no services links (fixed, with a test).
- Not loaded or run: Margelo react-native-skills (no native module or native code was added; only Expo Router JS), `engineering:testing-strategy`, `design:ux-copy` and `design:accessibility-review` (no new screen or copy; disabled controls are removed from the tree, not visually hidden, so no orphaned focus targets), Web Designer Pro, Impeccable, Callstack native testing.

### Acceptance checklist

Done and verified locally:

- Registry, eight industry templates, prerequisites (`consultations` needs `inbox`, `membership` needs `spaces`) and fail-closed parsing: `node --test packages/app/business/capabilities.test.ts` (5 pass).
- Navigation for two distinct businesses (furniture vs restaurant): tabs, rail, drawer, header actions, website menu and footer drop disabled modules; native guarded screens listed per stack; nested screens must share their parent's module: `registry.test.ts` and `web-site-model.test.ts` (18 pass).
- Database ownership claim (claimed, confirmed, industry change, mismatch refused, malformed marker, race): `node --test packages/payload/src/business/claim.test.ts` (6 pass).
- Every web module route has its `requireBusinessModule` guard: `apps/web/lib/business-routes.test.ts` (2 pass, run on a copy because the local install is blocked).

Built, verified only in CI (local `pnpm install` is blocked, see below):

- Restaurant deployment's built Payload config: disabled collections deny read/create/update/delete/readVersions even for an admin, their custom endpoints and `/exports/piece` answer 404, enabled collections keep their rules, and `/business-capabilities` ignores request headers (`packages/payload/src/__tests__/business-capabilities.test.ts`).
- Real Postgres: `onInit` claims the database, a second business is refused with the marker unchanged, and `payload-kv` is not exposed over REST (`integration.test.ts`).
- Typecheck, lint, jest native, web build and furniture checkout regressions.

Remaining:

- Browser and device evidence of enabled/disabled routes on web, iOS and Android (needs a running stack and simulators; not run).
- Two live stacks side by side, end to end; the documented two-database provisioning was not executed here.
- Per-business theme, brand and copy; Medusa-side ownership marker and per-module store API gates; seed catalogs for industries other than furniture; industry-specific modules.

Blocked locally: `pnpm install` cannot fetch two git-hosted dependencies (codeload.github.com answers 403 through the sandbox proxy), so full typecheck, lint, jest and Payload tests run only in CI.
