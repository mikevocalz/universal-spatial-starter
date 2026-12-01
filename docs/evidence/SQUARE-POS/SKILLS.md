# Square POS and Medusa — initial draft

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | External payment vs order vs connection | Reconciliation identity rules |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | square-sync/reconciliation.ts | Pure matching policy and negative test fixtures |
| Expo UI | skills/expo/expo-ui/SKILL.md | POS implementation specification | Native controls and platform verification gate; no UI implemented yet |

## Principal commerce and payments architect — implementation gates

- Depends on Square merchant connection, with per-merchant/location mapping and least-privilege scopes. Do not treat a seller as a Better Auth customer identity.
- Medusa remains authority for online price, stock, orders and fulfillment; explicitly configure catalog/inventory sync ownership per merchant and stock location, map Square variation IDs to Medusa variant IDs, import POS orders without recharging. Preserve Payload content.
- Separate reconciliation from payment provider: medusa-square sync, medusa-square-payment optional payment module provider, separate Stripe platform billing and RevenueCat entitlements. Never create a Square payment for a Stripe-paid order. Verify Square Orders fees before enabling cross-processor exports.
- Durable inbox/outbox and unique composite external IDs, signed Square webhooks, version-aware updates, tombstones, conflict queue, replay, inventory deltas and reconciliation. No dual-write loops or stock deduction twice. Existing Postgres infrastructure.
- Commerce/CRM UI: connect merchant, select locations, catalog preview/import, sync status, orders, customers, inventory and reconciliation. POS register, scanner, receipt, refund, cash reconciliation, Terminal and eligible native reader/Tap to Pay; validate Square SDK and Expo development builds separately. Use packages/ui and native Expo controls; accessibility and responsive proof.
- Stage appointments, loyalty, gift cards, invoices, team/labor and reports behind verified capabilities and permissions; shared calendar #93/#94 for bookings. Do not advertise unsupported hardware/platforms.
- Official API reference https://developer.squareup.com/reference/square ; Better Auth https://better-auth.com/docs/concepts/plugins ; Medusa https://docs.medusajs.com/cloud/ai-toolkit/docs-mcp/integrate-providers.
- CI, actual SDK/hardware, OAuth and sandbox payment tests pending. This is a reconciliation primitive, not a registered payment provider or live sync job.
