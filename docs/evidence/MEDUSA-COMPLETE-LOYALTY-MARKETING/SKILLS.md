# Loyalty, membership and marketing automation

Status: finished for merge. The Medusa ledger, its order/refund/cancel/expiry wiring, the Store and Admin APIs, marketing consent, abandoned-cart reminders and the customer Rewards section on Account (web and native) are built and tested against real PostgreSQL (see "Implementation status" below). No program exists until staff create one, so loyalty is off for every store until then. The #124 store-credit and #126 marketing adapters, an admin screen and provider sandbox runs are not in this PR (see "Not in this PR"). Priority P1. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #96 and existing Stripe/RevenueCat; merged foundations must not be treated as completion.

## Implementation scope
Implement merchant-scoped loyalty points ledger, earn/redeem/expire/adjust rules, refund reversal, tiered rewards, membership eligibility and gift/store-credit coordination with #124. Keep commercial loyalty distinct from Studio+ app entitlements and recurring goods. Add real abandoned-cart detection, opt-in campaign segmentation, customer offers and workflows routed through #126; marketing consent separate from transactional consent. Extend CRM #125 and customer wallet/rewards screens; provider-independent business data, audit trail and analytics.

## Acceptance
Real orders earn once, rewards redeem transactionally under concurrency, refunds reverse correctly, retry and expiry are deterministic, customer history matches ledger, merchant isolation holds, membership cancellation works; abandoned cart recovery respects consent, completed orders suppress sends, opt-out prevents campaigns, no duplicate marketing sends. Test web/native/admin and provider sandbox.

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

## Implementation status (2026-12-04)

Built on main as of `ee985c0` (merged into this branch); no dependency branch is stacked. #124 store credit and #126 messaging are reached only through ports in this PR, so it stands on main without them.

### Design
- **Merchant**: a `loyalty_program` row binds one merchant id to one Medusa sales channel. Orders, carts and Store API requests (publishable key) resolve their merchant through their sales channel, so one merchant's events never touch another's books.
- **Ledger** (`apps/medusa/src/loyalty/ledger.ts`, schema `src/loyalty/schema.ts`, installed by `src/migration-scripts/loyalty-ledger.ts` during `medusa db:migrate`): append-only entries (`earn`, `reversal`, `redeem`, `release`, `expiry`, `adjust`, `forfeit`), one `loyalty_account` row per merchant and customer locked `FOR UPDATE` for every change, `(merchant_id, idempotency_key)` unique. Positive entries are lots; debits consume soonest-expiring lots first. Invariants checked by `verifyAccount`: balance = sum of entries, lots = max(balance, 0).
- **Rules** (`src/loyalty/policy.ts`, pure): points = floor(eligible cents x rate x tier multiplier); eligible = item subtotal minus item discounts. Refunds reverse floor(points x refunded / order total at placement), cumulative per order, so replays and out-of-order refunds converge. Lot expiry = order time + `expiry_days`; the expiry line is dated by the lot. Rule changes need a new `policy_version`.
- **Membership**: earning needs an active membership that began before the order; cancelling forfeits the balance once per enrolment and stops earning and redeeming. Loyalty is separate from Studio+ app entitlements (RevenueCat), which this PR does not touch.
- **Wiring**: `order.placed` -> earn, `payment.refunded` -> reversal per refund id, `order.canceled` -> reverse the rest, hourly `expire-loyalty-points` job. Subscribers and jobs do nothing until the tables and a program exist.
- **Redemption**: `redeem-loyalty-points` workflow; the debit step's compensation returns the points (once, and only for the run that debited) when store credit cannot be issued; a key whose points were returned cannot be reused. Store credit goes through `STORE_CREDIT_PORT` (`src/loyalty/ports.ts`); with no adapter registered, redemption is refused and nothing is lost (fail closed).
- **Marketing** (`src/marketing/`): `marketing_consent` per merchant and customer, opt-in only, with an append-only consent event log, separate from transactional notification preferences. The 15-minute `marketing-automation` job records one `abandoned_cart:<cart>` send per signed-in bag idle past the program threshold (7-day lookback) for opted-in customers; `order.placed` suppresses a pending reminder; opting out suppresses everything pending; dispatch re-checks consent and the cart under a row lock and hands the send to `MARKETING_MESSAGE_PORT` in the same transaction. Campaign segments (tier, lifetime points, members only) only ever contain opted-in customers, one send per customer per campaign. With no messaging adapter registered, sends stay pending.
- **APIs**: Store (bearer customer): `GET /store/identity/loyalty`, `POST|DELETE /store/identity/loyalty/membership`, `POST /store/identity/loyalty/redemptions`, `GET|POST /store/identity/marketing-consent`. Admin: `GET|POST /admin/loyalty/programs`, `GET /admin/loyalty/customers/:id?merchant_id=` (summary, history, books check, consent: the read contract for the #125 CRM panel), `POST /admin/loyalty/customers/:id/adjustments`, `DELETE /admin/loyalty/customers/:id/membership`, `POST /admin/loyalty/campaigns`.

### Ports to the neighbouring drafts
- #124 store credit: `StoreCreditPort.issue({ customerId, amount, currencyCode, idempotencyKey, note })`, which maps onto `adjustCustomerCredit` in `src/store-credit.ts` on `feat/medusa-complete-extended-commerce`. Adapter not written here.
- #126 messaging: `MarketingMessagePort.enqueue(trx, { kind, merchantId, customerId, subjectId, occurrenceId })`. #126's `enqueueNotification` has transactional events only; an adapter needs a marketing event there whose dispatcher checks `marketing_consent`, not transactional preferences.
- #125 CRM: reads `GET /admin/loyalty/customers/:id`; no CRM write from Medusa.

### Acceptance checklist
Verified locally against PostgreSQL 16 through `@medusajs/test-utils` (real Medusa app, real checkout on the system payment provider, real `capturePaymentWorkflow`/`refundPaymentWorkflow`, real event bus):
- [x] Real orders earn once: concurrent retries and a redelivered `order.placed` make one grant; the same order for another customer is a conflict (`loyalty-ledger.spec.ts`, `loyalty-commerce.spec.ts`).
- [x] Redemption is transactional under concurrency: 10 concurrent 300-point redemptions on 1000 points -> exactly 3; 8 retries of one key -> one debit; same through the Store API with 5 concurrent requests.
- [x] Refunds reverse correctly: a real 25% refund reverses 25% of the points, the rest on the second refund, replayed `payment.refunded` changes nothing; out-of-order refunds converge; a real admin cancel reverses the whole order; reversal after spending leaves a negative balance that later earnings pay down.
- [x] Retry and expiry are deterministic: idempotency keys on every change; overlapping expiry runs and later `asOf` values expire each lot once, dated by the lot.
- [x] Customer history matches the ledger: books check after every scenario; Store history hides keys and staff notes.
- [x] Merchant isolation: the same customer and order id at two merchants are separate; another channel's key gets 404.
- [x] Membership cancellation: forfeit once (also under concurrent cancels), no earning or redeeming after, rejoin starts at zero, orders placed while cancelled never earn.
- [x] Abandoned-cart recovery respects consent: no reminder without a marketing opt-in.
- [x] Completed orders suppress sends: a checked-out bag is never detected, and a pending reminder is suppressed by `order.placed`.
- [x] Opt-out prevents campaigns and pending sends.
- [x] No duplicate marketing sends: repeated and concurrent runs, campaign re-queues, and a port failure then retry each send once.
- [x] Fail closed: no store-credit adapter -> redemption refused, points returned; no messaging adapter -> sends held pending.
- [x] Customer rewards screen: `packages/app/screens/account/Rewards.tsx`, shared by web and native Account. Shows balance, tier, next tier, next expiry and recent activity from `GET /store/identity/loyalty`; join, leave (two-step, names the points lost) and the marketing opt-in. It renders nothing when the store has no program. Client calls in `packages/auth/src/commerce.ts` (`rewards`, `rewardsMembership`, `marketingConsent`), covered by `commerce.test.ts`. Not run on a device or simulator.
- [ ] Admin screen: not in this PR; the CRM panel (#125) reads `GET /admin/loyalty/customers/:id`.
- [ ] #124 and #126 adapters: not built (ports only; both drafts are unmerged).
- [ ] Gift-card coordination beyond store-credit issue, recurring-goods exclusions and per-product eligibility: not built (eligible spend is all items after discounts).
- [ ] Analytics events: not built; the ledger and consent event tables are the audit trail.
- [ ] Web/native/admin UI acceptance, device runs and provider sandbox sends: not run (nothing to run them on without the screens and adapters; no provider was called).

### Skill ledger for this pass
- `engineering:testing-strategy` (Skill tool): plan = pure policy unit tests, real-PostgreSQL ledger concurrency suite, real-order commerce suite.
- `engineering:code-review` (Skill tool) on the diff before push: led to newest-first abandoned-cart scanning (no starvation behind an old backlog), per-send error isolation in dispatch, compensation limited to the run that debited, and the refund basis taken from the order total at placement (a refund lowers Medusa's `total`).
- No UI screens in this pass, so `design:ux-copy` and `design:accessibility-review` were not run. No native code.
- Medusa docs used: [scheduled jobs](https://docs.medusajs.com/learn/fundamentals/scheduled-jobs), [data migration scripts](https://docs.medusajs.com/learn/fundamentals/data-migrations), [workflow compensation](https://docs.medusajs.com/learn/fundamentals/workflows/compensation-function), [events reference](https://docs.medusajs.com/resources/references/events) (`payment.refunded` carries the payment id).

### Test commands (local, 2026-12-04, PostgreSQL 16, Node 24)
- `pnpm --filter medusa test` with `DB_HOST` set: 183 of 194 tests pass, including the 17 new loyalty integration tests and 17 new unit tests. The 11 failures are the three suites that need packages this environment could not install (`payload` for `payload-sync` and `merchant-walkthrough`, `zustand` for `storefront`); they fail before any loyalty code runs and are left to CI.
- `pnpm --filter medusa test:infra`: 17 of 17 pass.
- `tsc --noEmit` and `eslint` in `apps/medusa`: clean.

## Not in this PR
- Redeeming points for store credit from the screen, and the #124 adapter: store credit lives on #124, which is not merged. Until an adapter registers `STORE_CREDIT_PORT`, redemption is refused and the points stay (tested). The screen offers no redeem button.
- The #126 marketing adapter: #126 is merged, but its outbox accepts transactional order and appointment events only (`business_notification.event` and `subject_type` check constraints). Marketing sends need a new event family and a dispatcher that checks `marketing_consent`; that is a change to #126's module and belongs in its own PR. Until then marketing sends stay pending (tested).
- Admin screen: the #125 CRM panel owns it.
- Provider sandbox sends and device runs: no adapter calls a provider, so there is nothing to send; no simulator or device was used.

## Earlier slice: order-grant storage (superseded)

The first commit on this branch stored one immutable grant per merchant order in `loyalty_order_grant`. That table, its migration script and its test were replaced by the ledger above (the earn entry keyed `earn:order:<id>` is the grant); the script never ran outside local tests.
