# Complete CRM and customer management

Status: implemented. Backend CRM, admin panel, Medusa history, and the staff and customer screens in the mobile and web apps are built and tested (see "Implementation evidence" and "App screens" below). Device, simulator and browser runs were not done. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #80, #96; merged foundations must not be treated as completion.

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
| App routes | `packages/app/navigation/registry.ts`, `apps/mobile/app/customers*`, `apps/web/app/(shell)/customers` | `/customers` and `/customers/[id]` are `live` on mobile and web (staff roles, signed in). See "App screens". |

### Acceptance checklist

- [x] Medusa test order lands in the right CRM profile: `apps/medusa/integration-tests/http/crm.spec.ts` places two orders through the Store API (system payment provider) and runs the CRM's exact Admin API reads with a secret key: each customer gets only their own order and return; no key, the publishable key or a bad key gets 401. Local run against real Medusa: 2/2 pass.
- [x] Profile shows only the linked customer's orders and returns, drops any foreign row, and survives Medusa failing (`crm.integration.test.ts`, faked Medusa over HTTP).
- [x] Quotes and booking history in the profile; booking and customer notes on slots stay hidden.
- [x] Filtering and search; cross-account isolation (advisor A cannot list or open advisor B's customer, staff rows are never CRM records, customers and merchandisers get 403).
- [x] Consent: customer-only opt in, stamped and audited; staff cannot opt a customer in.
- [x] Export permissions, CSV injection guard and audit.
- [x] Deletion/retention on account delete, with audit.
- [x] Payload's history reader against a booted Medusa: `packages/payload/src/crm/medusa-history.live.test.ts` places two orders through the Store API, makes a secret key, and runs `readCommerceHistory` (the function the profile endpoint calls) against the real server. Each shopper gets only their own order. CI's `medusa` job runs it after `pnpm seed` and `medusa develop`. Local run on PostgreSQL 18: 2/2 pass.
- [x] Customer-facing marketing choices in the app: Account shows email, text and push switches for a signed-in customer (`screens/crm/AccountCrm.tsx`), written to `users.communication` with the customer's own session.
- [x] Staff list and record screens in the mobile and web apps (`screens/crm/CustomersScreen.tsx`, `CustomerScreen.tsx`), reached from Account by staff roles. Jest render tests only; not opened on a device, simulator or browser.
- [x] The mounted Payload HTTP handler and real Medusa in one run, on separate disposable PostgreSQL databases. Two customers sign up, exchange real Better Auth JWTs, link their Medusa identities and complete system-provider orders. The wrong customer token is refused. The assigned advisor sees only the correct order, the other customer is not found, and the customer cannot open the staff record.
- [ ] Admin panel and web routes opened in a browser. CI typechecks and builds them; nobody has looked at them.
- Decision: deleting a customer erases their Payload CRM record (notes, threads, quotes, booked slots) and leaves Medusa's customer and orders in place. Orders are commercial and tax records that Medusa owns; erasing them is a Medusa admin action, outside the CRM.

### Commands run (local, PostgreSQL 16, Node 24)

- `ATELIER_TEST_DATABASE_URL=… node --test --test-concurrency=1 'src/**/*.test.ts'` in `packages/payload`: 440 pass, 1 fail (`content.integration.test.ts`, fails the same way without this change because `@acme/ui` dependencies are not installed here).
- `node --test src/crm/crm.test.ts src/__tests__/crm.integration.test.ts`: all pass (13 unit, 11 integration).
- Migration: `migrate`, `migrate:down`, `migrate` on an empty database; `migration-sql.test.ts` passes.
- `apps/medusa`: the http integration run of `integration-tests/http/crm.spec.ts` (jest, local PostgreSQL): 2 pass; `tsc --noEmit` and eslint clean.
- `eslint src` in `packages/payload`: clean. `tsc --noEmit`: no new errors outside the ones caused by the missing `@acme/ui` install.
- `node tooling/verify-routes.mjs` and `packages/app/navigation` tests: same results as main.

### App screens (2026-12-04)

| Screen | Where | Notes |
| --- | --- | --- |
| Customers | `packages/app/screens/crm/CustomersScreen.tsx`; `apps/mobile/app/customers.tsx`, `apps/web/app/(shell)/customers/page.tsx` | Search by name or email, segment filter, "Only my customers", pages of 25. Reads `GET /users/crm`. |
| Customer | `packages/app/screens/crm/CustomerScreen.tsx`; `apps/mobile/app/customers/[id].tsx`, `apps/web/app/(shell)/customers/[id]/page.tsx` | Profile, Medusa orders and returns, quotes, appointments, conversations and notes, plus the add-note form when `permissions.canAddNote`. A 404 reads as "Customer not available", so scope is not disclosed. |
| Account | `packages/app/screens/crm/AccountCrm.tsx`, lazy in `AccountScreen.tsx` | A customer gets "News from ATELIER" with email, text and push switches; staff get a "Customers" row. A refused save leaves the switch as it was. |

The screens gate on the role from `users/me` for what to show; the server checks role and advisor assignment on every call. Client types live in `packages/app/crm/types.ts`, so the app never imports the Payload package. State is Zustand (`useFields`, `useInstanceStore`); UI is `@acme/ui` and `@acme/ui/tw`.

### Commands run (2026-12-04, PostgreSQL 18, Node 26)

- `packages/payload`: `ATELIER_TEST_DATABASE_URL=… pnpm test`: 481 tests, 478 pass, 3 skipped (suites that need an env var), 0 fail. CRM: 13 unit and 11 Postgres integration.
- `packages/payload`: `ATELIER_MEDUSA_TEST_URL=http://localhost:9125 … node --test src/crm/medusa-history.live.test.ts` against `medusa develop` on a migrated, seeded throwaway database: 2 pass.
- `packages/app`: `node --test crm/model.test.ts`: 5 pass. `jest screens/__native_tests__/CrmScreens.native.test.tsx`: 9 pass (signed out, customer refused, list and "mine" filter, record with orders and quotes, add note, 404, Medusa down, marketing opt-in, refused save, staff row).
- `node tooling/verify-routes.mjs`: 47 live routes match the registry, `/customers` and `/customers/[id]` included. `node tooling/verify-semantic-ui.mjs --strict`: 0 raw intrinsics.

### Skill ledger (implementation)

- `engineering:testing-strategy`: unit tests for the pure scope/filter/CSV/history parts, Postgres integration tests through the mounted endpoints with real sessions, and a real-Medusa contract test for the two Admin API reads.
- `payload` · `packages/payload/node_modules/payload/skills/payload/reference/ACCESS-CONTROL.md`: collection read returns a `Where` for notes; field access stays boolean and per document.
- `design:ux-copy`: panel copy says what is empty and why (for example "No store account is linked to this customer yet"), errors say what failed and what to do.
- `design:accessibility-review`: one labelled section, `h2`/`h3` headings, every table captioned, every control labelled through the shared form controls, `role="status"`/`role="alert"` for async states, and no pointer-only actions. Not checked with a screen reader or in a browser.
- `engineering:code-review`: run on this diff before the push.
- `no-ai-slop`, `design:ux-copy`, `verification-before-completion`, `ecc:security-review` (2026-12-04): screen copy says what is empty and why, and errors say what to do next; every claim above names the command that produced it.
- Not loaded or not available here: Web Designer Pro, Impeccable, Callstack native testing, device runs.

### Joined CRM acceptance (2026-12-05)

`ATELIER_CRM_TEST_PAYLOAD_DATABASE_URL` points to a separate local database ending in `_test`. Use a seeded local Medusa with the development system payment provider and its default local Better Auth issuer/JWKS. Run `src/crm/medusa-history.live.test.ts` with the local Medusa URL and disposable admin login. The test starts the same Payload request handler the web and admin hosts mount at `http://localhost:3000/payload-api` and stops it afterward. It does not use a production database, payment provider, secrets, or an external message sender.

The live suite passed 3 tests on PostgreSQL 16.16. The joined case verified customer sign-in, linking, order ownership and the CRM total, the advisor's scoped CRM read and private cache policy. The Medusa CI job now creates a separate database and runs the joined case. A browser run through the actual Next/Payload admin route and a device run remain unverified.

- `payload` installed package skill, `skills/payload/SKILL.md`: exercise the real mounted endpoint and its existing access controls without changing data ownership.
