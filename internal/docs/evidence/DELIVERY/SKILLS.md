# Delivery providers — initial draft

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | delivery-providers/quotes.ts and uber-direct.ts | Shared quote contract and test seam |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | Quote vs booking vs fulfillment | Quote never dispatches or reserves |
| Backend architecture | vercel:create-a-backend (agent plugin skill, not in skills/) | Provider workflow plan | Existing Postgres workflow/event infrastructure, no extra Redis |

Official docs: https://docs.medusajs.com/resources/commerce-modules/fulfillment/fulfillment-provider ; https://developer.uber.com/docs/deliveries/get-started ; https://developer.uber.com/docs/deliveries/guides/authentication. Medusa Docs MCP integration guide required for full provider wiring: https://docs.medusajs.com/cloud/ai-toolkit/docs-mcp/integrate-providers (not available here).

## Principal commerce/fulfillment engineer — acceptance criteria

- Register actual Medusa fulfillment providers, stock-location-specific shipping options and merchant credential lookup. Check quote expiration, currency, weight/dimensions, service area and availability before dispatch. Preserve existing white-glove capacity module.
- Uber Direct first; add Shippo parcel rates/labels/returns, DoorDash Drive, Roadie and ShipStation adapters; first-party driver dispatch as separate adapter. Provider credentials and production access may require onboarding.
- Create/cancel/track delivery with durable Postgres workflow, idempotency keys, signed webhook validation, event ordering, cancellation fee disclosure, retry/reconciliation. No blind fallback after ambiguous dispatch. Preserve manual fulfillment.
- Medusa Fulfillment: dispatch queue, delivery dashboard, tracking, pickup zones, carrier labels, own drivers with consent and proof of delivery. CRM/customer: order timeline and tracking link. Use existing design system, native controls, calendar #93/#94.
- Notify via Twilio, Resend and Expo push using transactional outbox and per-channel deduplication; opt-in/STOP rules for SMS, transactional vs promotional consent.
- Sandbox proof, checkout, unit/type/lint, Postgres multi-worker/replay, mobile/browser accessibility and screenshots required. No live dispatch, credentials, charges or deployment. Initial adapter not registered in medusa-config. Tests not run here.
