# Transactional calendar and appointment scheduling

Status: merged as the transactional core of #107 (consultation booking, transactional move and drag, weekly offers, the scheduling outbox and its relay into the #126 notification outbox). Deposits, holds, waitlist, capacity above one, delivery reschedule and browser/device runs stay open on #107; see the checklist below. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #94.

## Implementation scope
Extend packages/ui/scheduling/AdminSchedule.tsx, Payload consultation slots and Medusa delivery calendar without replacing the Moyo-derived scheduler. Implement service/staff/resource availability, duration and capacity, deposits, holds, waitlist, cancellations, recurrence and transactional move/reschedule with authorization and expected revision. Use existing transaction/lock helpers; coordinate locks for resource/time and protect against overlaps across slots; no cancel-then-book race. Preserve Fishjam room access and white-glove slot rules; durable notifications through messaging lane.

## Acceptance
Prove simultaneous bookings/moves cannot overbook, stale drag returns conflict, failed move preserves original, DST gaps/folds and timezone render correctly, keyboard alternative to drag, customer/staff access, reload persistence and booking/payment rollback. Integration tests plus iOS/Android and browser evidence; closes #107 only when all gates pass.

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

## Implemented slice: consultation booking capacity

The existing Payload booking endpoint now acquires customer → slot → advisor
transaction locks before checking the customer cap or booked intervals. Booking by
either side's overlapping offers can no longer double-book that participant,
even when the two requests reference different slot IDs. Half-open UTC intervals
allow back-to-back bookings, including a repeated local clock reading at a fall
DST fold. A conflicting request returns 409 and leaves its offer open; the
existing per-customer cap returns 429. Role checks run before any lock. No schema,
calendar UI, route, Fishjam, commerce, or notification contract changes.

The real PostgreSQL regression invokes the registered booking handler against
migrated synthetic data with independent requests, checks the persisted loser,
and verifies 401/403 and the adjacent fall-fold case. The first two tests saw two
201 responses each on the proposal baseline. The branch records outcomes for
booking only: the open list can still include a conflicting offer until booking;
manual date edits and future move paths are not covered by these locks. A
reschedule endpoint with expected revision, common lock order and rollback, DST
gap handling for wall-time input, availability, deposits/capacity/holds, waitlist,
recurrence, and actual browser/iOS/Android flows remain open.

### Implementation skill ledger

- Payload 4.0.0-beta.12, `packages/payload/node_modules/payload/skills/payload/SKILL.md` and `reference/ADAPTERS.md`: nested Local API operations keep the same transaction request; `consultations.ts` and its PostgreSQL regression.
- `skills/mattpocock/engineering/codebase-design/SKILL.md`, `domain-modeling/SKILL.md`, and `tdd/SKILL.md`: exercised the existing endpoint interface through real PostgreSQL; preserved the existing definition of a booked consultation and isolated participant capacity checks from slot creation/Medusa fulfillment.
- No UI or provider work in this slice. Device, design-review, and integration work for the remaining scope are still pending.

## Implemented slice: transactional move, drag, weekly offers, outbox (2026-12-03)

Production call sites, all registered on the `consultation-slots` collection
(`packages/payload/src/inbox/consultations.ts`, shared rules in
`packages/payload/src/inbox/scheduling.ts`):

- `POST /consultation-slots/:id/move` `{ expectedRevision, toSlotId }`: the
  customer, the advisor or an admin moves a booking to another open time of the
  same advisor. Target booked and source reopened in one transaction, so there
  is no cancel-then-book window. `{ expectedRevision, startsAt, endsAt }`:
  the advisor or an admin changes a slot's own time (the calendar drag); a
  booked slot keeps its id, customer, thread and Fishjam room. Customers get
  403 for time edits, non-participants 404, a stale revision or overlap 409.
- One lock order for every write: customers → slots → advisors (each group
  ascending). Book, cancel, join, move and series all follow it. A time edit
  made through the collection (admin REST/admin UI) initially took those locks;
  the follow-up below now requires the calendar endpoint for any existing time edit.
- `revision` on every slot, bumped by a field hook on every update, exposed in
  `SlotView` and accepted as `expectedRevision` by book/cancel (optional) and
  move (required).
- `POST /consultation-slots/series`: an advisor (or an admin naming `staff`)
  offers one wall time weekly in an IANA zone. DST gap days are skipped and
  listed, a fall-back fold takes the earlier reading, past days and days
  overlapping the advisor's existing slots are skipped; created under the
  advisor lock with a shared `seriesId`. Wall-time conversion is
  `inbox/zoned-time.ts` (Intl only, no new dependency).
- `scheduling-events` collection (the outbox for #126): `appointment.booked`,
  `.moved`, `.cancelled`, `.reopened`, written in the slot's own transaction
  with a unique `<type>:<slot>:<revision>` key; ids and times only, no names,
  notes, emails or phones; `dispatchedAt` is left for the messaging lane.
  Read by admin/ops only; nobody writes it over REST.
- Migration `20261203_211837_scheduling_revisions_outbox` (generated with
  `payload migrate:create` on Postgres 16, down() reordered for the
  CASCADE check).
- `@acme/ui/admin/schedule` (`AdminSchedule`): optional `onMove`. Entries with
  a revision drag within their column (15-minute snap) or move from the
  always-open appointment list (labelled native time field + Move button;
  Enter submits). Progress goes to a persistent `role=status`, conflicts to
  `role=alert` naming where the appointment stays. The Payload consultation
  calendar posts the move with the expected revision, refuses a wall time that
  does not exist on a DST day, refreshes after every attempt and keeps the list
  mounted during the reload so keyboard focus survives. The Medusa delivery
  calendar stays view-only.

### Evidence (run locally, 2026-12-03)

- `packages/payload/src/inbox/scheduling.integration.test.ts`, real Postgres 16
  (`ATELIER_TEST_DATABASE_URL` to a local `_test` database, migrations applied
  by the test): 11 tests pass — two simultaneous moves into one open time
  (one 200, one 409, loser unchanged), move vs. new booking of the same time,
  stale revision 409 with no change, a fault injected after both slot writes
  (Postgres trigger on `messages`) rolls back both slots, the thread and the
  outbox, booked-slot drag keeps the Fishjam room and refuses overlap, two
  simultaneous drags of different slots onto one time (one wins), two drags
  from the same copy (one stale), access (401/403/404, other advisor's slot
  409), reload via `GET /mine` after a move plus cancel/reopen events,
  collection time-edit guard and revision bump, weekly offer across the New
  York spring gap and fall fold, admin must name an advisor.
- Mutation check: with the slot and advisor locks made no-ops, the three race
  tests fail (`not ok` 1, 2, 6); restored before commit.
- `zoned-time.test.ts` (7 unit tests: New York, London, Kolkata, Sydney fold,
  invalid inputs, series planning), `packages/ui/scheduling/calendar.test.ts`
  (drop snapping, time parsing), access matrix, migration SQL/discovery tests
  and the earlier consultation booking test all pass. Targeted `tsc` and
  ESLint on the changed files are clean.
- Local install could not fetch GitHub-hosted tarballs (Kinetrell, Nitro
  forks), so the full monorepo typecheck/build/`content.integration.test.ts`
  were not run locally; CI is the source for those.

### Acceptance checklist (#107)

| Acceptance item | State |
| --- | --- |
| Simultaneous bookings/moves cannot overbook | Done, verified (Postgres race tests for book, move, drag) |
| Stale drag returns conflict | Done, verified at the endpoint (409); calendar shows the alert and reloads — browser run pending |
| Failed move preserves original | Done, verified (injected fault, full rollback incl. outbox) |
| DST gaps/folds and timezone | Server: verified (series + booking fold test). Calendar refuses gap times in the browser zone — browser run pending |
| Keyboard alternative to drag | Built (list form); not yet exercised in a real browser or screen reader |
| Customer/staff access | Done, verified for move/series/book |
| Reload persistence | Verified at the API (`/mine` after move); browser reload pending |
| Durable notifications via messaging lane | Done: Payload outbox rows are relayed into the Medusa notification outbox (#126) by `relay-appointment-notifications`; real Postgres test on both sides |
| Fishjam room access preserved | Drag keeps the room; move/cancel close the old room after commit (unchanged Fishjam calls, no live calls made) |
| Booking/payment rollback, deposits | Not started: consultations carry no payment yet; deposits need a Medusa/Stripe test-mode design decision |
| Holds | Delivery holds already exist (Medusa); consultation holds not started |
| Waitlist | Not started (the `appointment.reopened` event is the hook it will consume) |
| Service/staff/resource availability, capacity > 1 | Not started beyond one-advisor-one-customer overlap rules |
| Recurrence | Weekly offers done; editing/cancelling a whole series not started |
| Medusa delivery calendar reschedule of a confirmed order | Not started (view-only) |
| iOS/Android and browser evidence | Not run; needs devices/a running admin host |

### Implementation skill ledger (this slice)

- `packages/payload/node_modules/payload/skills/payload/SKILL.md` (Payload
  4.0.0-beta.12): field `beforeChange` hooks run after field access, used for
  the revision bump; nested Local API calls share `req`'s transaction.
- `engineering:testing-strategy`: race, stale, rollback, access, DST and
  persistence cases on real Postgres; pure helpers unit-tested.
- `design:accessibility-review` on `AdminSchedule`: found focus loss when the
  list unmounted during a reload; fixed by keeping entries mounted.
- `engineering:code-review` on the diff: admin series without a named advisor
  now 400s.
- Not available or not run here: Web Designer Pro, Impeccable, Callstack
  native testing, device runs, Mobbin.

## Confirmed white-glove delivery reschedule (2026-12-05)

The Medusa Delivery calendar has a separate staff-only rescheduling form for
confirmed orders. Its destination picker lists open configured windows for a
chosen civil day in the current delivery zone. Checkout holds never appear in
the picker as movable orders. The browser reads the current revision with options,
sends it with the selection, and refreshes options on a conflict. The server
rechecks the order's delivery zone and fulfillment status, disallows expired
or DST-ambiguous windows, checks capacity under the same PostgreSQL lock as
checkout, and moves the existing booking in one update. Failed moves leave
the old slot booked. No payment, fulfillment, email, or Square action is
initiated by this form.

- Routes: `GET /admin/delivery-calendar/:id/reschedule?date=YYYY-MM-DD` and
  `POST /admin/delivery-calendar/:id/reschedule` with
  `{ date, window_id, expected_revision }`, using a staff actor. Reads and
  writes are no-store. No customer identity or contact details are returned.
- `Migration20261205114800` adds the booking schedule revision with a default
  for existing rows; local test only, no production migration applied.
- Focused PostgreSQL 16.16 fixture ran the real migration SQL and the exact
  production handlers with a test adapter for the Medusa query/service. It
  passed access and privacy, expiry/wrong zone/fulfilled order rejection, a
  checkout hold competing on the same destination lock, stale moves, and
  readback and capacity conservation. The registered Medusa HTTP regression
  in `commerce.spec.ts` exercises the same race through full checkout; it is not
  yet run in the full workspace. The filtered install ran out of local disk.
- Eight independent unit vectors checked New York spring-forward, fall-back,
  midnight and already-started windows. Headless Chromium at 430px with its
  zone set to Los Angeles exercised the real form and shared UI components
  against a fixture: keyboard use, local calendar day, exclusion of holds,
  refusal/refresh with a new revision, and successful save. Focused strict
  TypeScript passed for the calendar route and UI with SDK declarations.
- Source references: repo's `internal/skills/mattpocock/engineering/tdd/SKILL.md`
  and existing Medusa Service Factory and Locking Module integration. New
  controls use the existing semantic host library; no new UI or date package.
  Web Designer Pro, Impeccable and native/device tests were not used here.

This advances #107 without closing it. Delivery-specific notifications,
consultation deposits/holds/waitlist, capacity above one for consultations,
whole-series changes and device acceptance still need their own verification.

### Consultation calendar DST and browser proof

A Chromium fixture running the actual Payload calendar and shared schedule
reproduced a booking that incorrectly grew from 30 to 90 minutes when moved
off a spring-forward transition. The calendar now preserves elapsed minutes,
rejects ambiguous fall-back target times rather than choosing an offset, and
identifies offsets in event labels on transition days (including bookings that
cross the repeated hour). Conflicts refresh the calendar without asserting
that another operator's move did not happen.

- Exact browser components exercised in a 430px New York browser fixture,
  with Payload transport stubbed: keyboard and drag, spring gap and fold
  refusal, committed UTC duration and revision after refresh, offset labels,
  and calendar conflict/reload. Before the patch the same keyboard move
  POSTed 09:30Z instead of 08:30Z. Browser evidence is not native evidence.
- Seven Node tests covered the move helper and existing calendar layout.
  Focused strict TypeScript passed on both admin calendar hosts.
- Used the exact Payload 4.0.0-beta.12 release's shipped
  `skills/payload/SKILL.md` for the existing custom REST boundary; no new
  Payload endpoint, dependency, schema or credentials in this DST fix.

### Keep every existing consultation move on the same path

Editing a consultation's date in the generic Payload document form could move
a booked consultation without adding an inbox message or notification event.
It could also change an open slot without joining the booking lock. Existing
start/end writes now require the same calendar move endpoint for admins and
advisors. First-time availability creation and normal note edits still work.

The focused fixture used Payload 4.0.0-beta.12, PostgreSQL 16.16, the actual
consultation/outbox collections and the registered book and move handlers.
Provider transports were stubbed to prevent delivery. Before the fix a generic
nonoverlapping booked-slot time update succeeded; the same fixture now checks
409 for both booked and open slots without changing their date/revision. The
calendar move preserves the edited note and writes exactly one new notification
event and inbox message. Added those expectations to the full scheduling test.
The Payload skill's standard document-hook/local transaction boundary informed
this change. No new schema, permission role, or live send.
