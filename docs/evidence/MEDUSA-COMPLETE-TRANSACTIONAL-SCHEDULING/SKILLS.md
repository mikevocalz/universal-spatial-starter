# Transactional calendar and appointment scheduling

Status: partial implementation draft; consultation booking safety has landed on this branch, not the complete scheduling workflow. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #94, issue #107; merged foundations must not be treated as completion.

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
