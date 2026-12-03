# Complete CRM and customer management

Status: implementation draft. Backend CRM, admin panel and Medusa history implemented and tested locally (see "Implementation evidence" below); app (mobile/web) CRM screens not built. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #80, #96; merged foundations must not be treated as completion.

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

## Implementation evidence (CRM records, 2026-12-03)

A CRM customer is the existing `users` row with role `customer`. No second
identity, and no copy of a Medusa order or price: orders and returns are read
live from the Medusa Admin API by the immutable `users.medusaCustomerId` link.

### What is built

| Area | Where | Notes |
| --- | --- | --- |
| Scope | `packages/payload/src/crm/policy.ts` | admin/ops: every customer; sales-rep/designer: customers with `users.advisor` = them; others and service accounts: none. One helper feeds field access, the notes collection and every endpoint. |
| Customer fields | `collections/Users.ts`, migration `20261203_211720_crm_customer_records` | `advisor`, `segments`, `communication` (email/sms/push consent, `consentUpdatedAt`), `location` (city/region/country/timeZone). Staff fields are read only by staff in scope; consent is changed only by the customer, stamped and audited (`crm.consent.changed`). |
| Notes | `collections/CustomerNotes.ts` | append-only, written only by the endpoint, read only in scope, never by the customer. |
| List and search | `GET /payload-api/users/crm` | q (name/email), segment, advisor (me/none/id), consent, linked, pages of up to 50, sort. |
| Profile | `GET /payload-api/users/:id/crm` | profile, consent, location, Medusa orders and returns (`crm/medusa-history.ts`), quotes, appointments, conversations, notes, merged activity, permissions, and for managers the advisors to assign. Out of scope answers 404. Medusa down answers `unavailable`, never an error page. |
| Changes | `PATCH /payload-api/users/:id/crm`, `POST /payload-api/users/:id/crm/notes` | advisor and location: managers only; segments and notes: anyone in scope. Audited (`crm.customer.updated`) with location values left out of the audit row. |
| Export | `GET /payload-api/users/crm/export` | CSV, admin/ops only, at most 5000 rows, formula cells neutralised, every export audited (`crm.customers.exported`, search text recorded only as `set`). |
| Deletion | `Users.ts` `beforeDelete` | deleting a customer deletes their conversations, messages, quotes and notes, frees their consultation slots, and writes `crm.customer.erased` with counts. |
| Admin route | `packages/payload/src/admin/CustomerCrmPanel.tsx` (Users `crmPanel` ui field, import map regenerated) | shared `@acme/ui/admin/table` DataTable, `@acme/ui/admin/form-controls` and `@acme/ui/html/host`; segment, advisor and note controls only when `permissions` allow. |
| App routes | `packages/app/navigation/registry.ts` | `/customers` and `/customers/[id]` registered as `planned` (staff roles, signed in). Not built. |

### Acceptance checklist

- [x] Medusa test order lands in the right CRM profile: `apps/medusa/integration-tests/http/crm.spec.ts` places two orders through the Store API (system payment provider) and runs the CRM's exact Admin API reads with a secret key: each customer gets only their own order and return; no key, the publishable key or a bad key gets 401. Local run against real Medusa: 2/2 pass.
- [x] Profile shows only the linked customer's orders and returns, drops any foreign row, and survives Medusa failing (`crm.integration.test.ts`, faked Medusa over HTTP).
- [x] Quotes and booking history in the profile; booking and customer notes on slots stay hidden.
- [x] Filtering and search; cross-account isolation (advisor A cannot list or open advisor B's customer, staff rows are never CRM records, customers and merchandisers get 403).
- [x] Consent: customer-only opt in, stamped and audited; staff cannot opt a customer in.
- [x] Export permissions, CSV injection guard and audit.
- [x] Deletion/retention on account delete, with audit.
- [ ] End-to-end with a real Better Auth customer whose `medusaCustomerId` is linked by the live link flow and a real Medusa running beside Payload. The two halves are tested separately (Payload with a fake Medusa, Medusa with the same queries); the joined run is not done.
- [ ] Medusa-side anonymisation of the customer on deletion (Medusa keeps its order records; Payload erases its own).
- [ ] Customer-facing communication-preferences screen in the app (the fields and access exist; no screen).
- [ ] Staff CRM list/detail screens in the mobile and web apps (registry entries only). Not verified on any device or browser.
- [ ] Admin panel rendered in a browser. It is written against the shared components and regenerated import map but was not opened here: `@acme/ui` dependencies could not be installed in this environment (git-hosted packages blocked), so CI is its first typecheck and build.

### Commands run (local, PostgreSQL 16, Node 24)

- `ATELIER_TEST_DATABASE_URL=… node --test --test-concurrency=1 'src/**/*.test.ts'` in `packages/payload`: 440 pass, 1 fail (`content.integration.test.ts`, fails the same way without this change because `@acme/ui` dependencies are not installed here).
- `node --test src/crm/crm.test.ts src/__tests__/crm.integration.test.ts`: all pass (13 unit, 11 integration).
- Migration: `migrate`, `migrate:down`, `migrate` on an empty database; `migration-sql.test.ts` passes.
- `apps/medusa`: the http integration run of `integration-tests/http/crm.spec.ts` (jest, local PostgreSQL): 2 pass; `tsc --noEmit` and eslint clean.
- `eslint src` in `packages/payload`: clean. `tsc --noEmit`: no new errors outside the ones caused by the missing `@acme/ui` install.
- `node tooling/verify-routes.mjs` and `packages/app/navigation` tests: same results as main.

### Skill ledger (implementation)

- `engineering:testing-strategy`: unit tests for the pure scope/filter/CSV/history parts, Postgres integration tests through the mounted endpoints with real sessions, and a real-Medusa contract test for the two Admin API reads.
- `payload` · `packages/payload/node_modules/payload/skills/payload/reference/ACCESS-CONTROL.md`: collection read returns a `Where` for notes; field access stays boolean and per document.
- `design:ux-copy`: panel copy says what is empty and why (for example "No store account is linked to this customer yet"), errors say what failed and what to do.
- `design:accessibility-review`: one labelled section, `h2`/`h3` headings, every table captioned, every control labelled through the shared form controls, `role="status"`/`role="alert"` for async states, and no pointer-only actions. Not checked with a screen reader or in a browser.
- `engineering:code-review`: run on this diff before the push.
- Not loaded or not available here: Web Designer Pro, Impeccable, Callstack native testing, device runs.
