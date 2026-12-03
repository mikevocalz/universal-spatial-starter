# Complete Square POS and Medusa synchronization

Status: implementation draft. Server-side sync is implemented and tested on PostgreSQL ([EVIDENCE.md](EVIDENCE.md)); the provider credential bridge, POS register and all device paths are **not implemented**, and no Square Sandbox or hardware verification is claimed. Priority P0. Baseline `33ede201399ac3d54e78a3f4e39d8cca9489dc69` (2026-12-02). Follows #95, #97, #113/#114 and issue #110; merged foundations must not be treated as completion.

## Implementation scope
Build on existing Square merchant authorization (do not duplicate fixes in #113/#114) and reconciliation.ts. Implement registered catalog/variation/location mapping, inventory ownership and delta synchronization, order/customer import, idempotent webhook inbox/outbox, version-aware conflict handling, replay and reconciliation dashboard. Add actual POS register workflow, checkout, receipts, refunds, cash closeout, scanner, Terminal and eligible native reader/Tap to Pay behind verified device/provider capabilities. Keep Square payments separate from Stripe, never recharge imported POS orders, never duplicate stock changes.

## Acceptance
Connect sandbox merchant, select stock locations, import catalog and customer/order, change inventory in configured direction, replay duplicate/out-of-order events, disconnect/reconnect without leakage, reconcile refunds and prove no duplicate payment or inventory deduction. Real PostgreSQL concurrency and access tests; report separately provider sandbox and physical hardware gates. No claims of device support without evidence.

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

## Payment reference validation

The existing reconciliation comparator now rejects null values, arrays,
unknown processors, and whitespace-padded identifiers before comparing payment
keys. The original comparator threw for null and could classify matching
unknown-processor records as duplicates. Valid references still deduplicate by
merchant, processor, and payment ID, not amount.

- `codebase-design` and `domain-modeling` · vendored engineering skills · hardened the existing reconciliation interface at the point where parsed payment references are compared, without introducing a second identity or changing OAuth.
- [Square Payments retrieval](https://developer.squareup.com/docs/payments-api/retrieve-payments) · confirmed that order and payment references identify different objects; nothing calls Square in this change.
- The comparator’s three test cases passed in an isolated Node TypeScript run using the assertions from its existing spec. The new malformed-input case reproduced a null crash before the fix. This did not exercise the app test runner, payment persistence, webhooks, checkout, real provider accounts, or device workflows.
