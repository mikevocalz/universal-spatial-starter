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

## Implementation pass 1 (2026-12-04)

Status after this pass: **backend and staff kitchen display implemented and tested on real PostgreSQL; customer screens, native controls and several scope items remain.** Still a draft; not ready to merge.

Dependencies: none stacked. Industry configuration (#123) and messaging (#126) are reached through narrow ports in this branch so it stands on main:
- `apps/medusa/src/modules/restaurant/feature.ts` reads `BUSINESS_INDUSTRY` (restaurant or grocery), `BUSINESS_ENABLE` / `BUSINESS_DISABLE` (module id `kitchen`; disable wins). Swap for #123's resolver once merged.
- `apps/medusa/src/modules/restaurant/notifications.ts` `KitchenNotifier` port. The default adapter sends nothing and leaves events pending; `src/jobs/flush-kitchen-notifications.ts` retries every minute. #126's `enqueueNotification` is the adapter to plug in once merged.

### What exists
- Custom Medusa module `restaurant` (`src/modules/restaurant`, migration `Migration20261204001632`): locations bound to stock locations, menu items on Medusa products, modifier groups/modifiers with per-currency minor-unit prices, kitchen tickets, ticket items and a ticket event timeline (unique `(ticket_id, request_id)` for retries).
- Cart: `POST /store/carts/:id/menu-items` validates required/optional/max choices and sold-out modifiers, prices the line exactly (variant calculated price + modifiers, integer minor units, custom unit price) through `addToCartWorkflow`; the add-to-cart, create-cart, update-line and complete-cart hooks refuse menu lines added any other way, tampered choices, stale prices, sold-out stock at the chosen kitchen, paused kitchens, unsupported modes and missing table/car details.
- Kitchen: `order.placed` creates exactly one ticket (idempotent, unique order_id) and moves the order's reservations to the kitchen's stock location; `order.canceled` cancels the ticket.
- Staff: `/admin/kitchen/locations/:id/tickets`, `/admin/kitchen/tickets/:id`, `POST /admin/kitchen/tickets/:id/transitions` (accept, start, ready, handoff, reject, cancel, reject_items) under the Locking Module, with version check (409 + current ticket), request_id replay, timestamps, Medusa cancel/refund, order edit + partial refund for rejected items, fulfilment from the kitchen's location (delivered for pickup modes, shipped for delivery). Staff can be scoped to kitchens by `user.metadata.kitchen_location_ids`.
- Customer: `GET /store/carts/:id/kitchen-status` (same access rule as checkout-status), `GET /store/restaurant/menu`, `GET /store/restaurant/locations`.
- Staff kitchen display: `packages/ui/kitchen/KitchenDisplay.tsx` (`@acme/ui/admin/kitchen`, semantic host elements, covered by the semantic-JSX audit) and Medusa admin route `src/admin/routes/kitchen/page.tsx` (polling, offline queue in browser storage resent with the same request id, reload on 409).

### Acceptance checklist
| Item | State | Evidence |
|---|---|---|
| Test order with required/optional modifiers, exact totals | Done, verified | `integration-tests/http/restaurant-kitchen.spec.ts` (19.73 unit price, 42.96 item total), `src/__tests__/restaurant-menu.unit.spec.ts` |
| Inventory at the chosen kitchen | Done, verified | same spec: sold-out per location, reservation at the chosen location, reservations moved |
| Kitchen receives once | Done, verified | spec: three concurrent reruns, one ticket |
| Staff progresses valid states, timestamps | Done, verified | spec + `restaurant-kitchen-state.unit.spec.ts` |
| Customer sees status | API done, verified; customer screen not built | spec (kitchen-status) |
| Customer notification | Port + retry verified with a test double; real messaging (#126) not wired | spec (pending then flushed) |
| Pickup / delivery fulfilment completes | Done, verified | spec (delivered; shipped + out_for_delivery) |
| Rejected items, reject/cancel with refund | Done, verified against Medusa's system payment provider | spec (14.24 total, refund 7; refund 3.5) |
| Two locations, staff scoping | Done, verified | spec |
| Concurrent updates | Done, verified | spec (stale/concurrent 409, request_id replay) |
| Offline/retry recovery | Server side verified (request_id replay); kitchen display queue built, unit-tested model only, not browser-verified | `packages/ui/kitchen/kitchen-model.test.ts` |
| Feature-off behaviour | Done, verified | spec (404s, no ticket) |
| Accessible web screens | Staff display built and reviewed against WCAG 2.1 AA in code (labels, live counts, focus return, Escape, 44px targets); no screen-reader or browser run | — |
| Native screens / native controls | Remaining | — |
| Customer menu/cart web screens | Remaining (store APIs exist) | — |
| Timed/scheduled preparation, grocery substitutions, weighted goods | Remaining (promised_at uses prep minutes only) | — |
| POS (#128) and delivery-provider lanes | Remaining; tickets carry order ids so adapters can subscribe without coupling | — |
| Stripe test-mode leg | Not run (no credentials used); refunds verified with Medusa's system provider only | — |

### Commands run
- `node scripts/test.mjs` in `apps/medusa` with local PostgreSQL 16 and Node 24: unit suites pass; `restaurant-kitchen.spec.ts` 17/17 pass; `commerce.spec.ts` passes. `storefront`, `payload-sync` and `merchant-walkthrough` specs cannot load here (`zustand`, `payload` not installable in this environment), so CI is the check for them.
- `tsc -p src/admin/tsconfig.json` (admin incl. KitchenDisplay) clean; ESLint on changed Medusa files clean.
- `node --test packages/ui/kitchen/kitchen-model.test.ts packages/ui/admin/semantic-jsx.test.ts` pass.

### Skill ledger (this pass)
- Read `internal/skills/mattpocock/engineering/codebase-design/SKILL.md`: ports for #123/#126 are the seams; the transition is one deep module behind one route.
- Read `internal/skills/mattpocock/engineering/domain-modeling/SKILL.md`: no glossary file exists; no glossary or ADR change made.
- Used Claude plugin skills `engineering:testing-strategy`, `design:ux-copy`, `design:accessibility-review`, `engineering:code-review` on this diff.
- `docs/spec/prompts/SKILLS.md` named above does not exist on main. `internal/skills/expo/expo-ui` and `internal/skills/impeccable` not loaded (no native or visual design work in this pass). Web Designer Pro, Callstack native testing and the Payload skill: not used (no Payload change).

### Known limits
- A ticket update and its timeline event are separate writes; if the event write fails after the version bump, a retry gets a 409 and staff reload.
- A rejected-item retry after a partial failure finishes the job: lines already removed from the order are not edited again, an order edit that fails part-way is cancelled instead of left open (an open order change blocks every later edit), and a kitchen edit left open by a crashed attempt is cancelled before the retry. A staff member's own open edit is never discarded; the kitchen's request is refused until it is finished. The refund is computed from captured minus total, so it is not repeated. Covered by three real PostgreSQL cases in `restaurant-kitchen.spec.ts` (refund provider down on the first try, order-change confirmation failing, a leftover kitchen edit versus a staff edit).

### Integration with current main

- Retained the consolidated Medusa checkout hooks and all existing retail ticket, delivery and credit checks. Kitchen validation is read-only and runs before any hold or payment side effect.
- Kitchen transitions now feed the existing business notification outbox when capture is configured. Order placement does not claim kitchen acceptance. Kitchen-owned fulfilments do not duplicate ready/dispatched notices; delivery confirmation still comes from Medusa. The HTTP regression checks actual outbox rows and retry behavior with no provider sends.
- The shared web/native confirmation receipt now polls the real kitchen-status route for restaurant/grocery deployments only. It renders the kitchen status and unavailable items, clears if access is refused, never guesses a status, and leaves the retail receipt untouched. Guest capability and account bearer behavior are covered at the client transport. The separate menu/cart ordering entry point, native ordering controls, scheduled preparation, grocery substitution/weight handling, and POS/provider integration remain open.
- The custom menu and fulfillment writes also enforce that the publishable key covers the cart's sales channel, and that account carts have their owner's bearer token. Guest carts still work on their own channel. The HTTP regression asserts both write routes reject the wrong channel or missing account auth and that neither writes anything.
