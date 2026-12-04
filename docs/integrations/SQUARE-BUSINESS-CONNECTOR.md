# Square Business Connector and Universal Spatial Starter adaptation

ATELIER is a reference business, not a hardcoded industry. One deployment, one business, separate Payload and Medusa databases. Preserve the existing Better Auth Square grant, private schema, POS/sync engine, Stripe and RevenueCat. No second OAuth flow, shared merchant token, Redis requirement or duplicate checkout.

## This change

- Manager-only GET /admin/square-business?location_id=...&resource=capabilities|booking-settings|bookable-staff|appointments. Appointments requires start and end ISO timestamps; staff and appointment lists accept cursor. Returns minimal operational fields, not contact details or tokens.
- POST /admin/square-business searches availability with location_id, start, end, service_variation_id and optional team_member_ids. No reservation or charge.
- Existing mapped location and active merchant binding determine identity. POS manage_staff permission required. The token broker requests the precise scopes; provider failure never falls back to an internal calendar.
- Sandbox only, Square API 2026-11-18, following existing connector. Scope report is permission evidence, not proof of provider plan or readiness.
- packages/app/business/adaptation.ts validates a versioned AI-generated proposal. It rejects unknown keys, unsupported modules, arbitrary routes, credentials, inconsistent ownership and missing prerequisites. It generates a preview of existing BUSINESS_* settings. Branding and ownership are proposals, not applied settings. No LLM call or automatic provisioning in this change.

## Setup and evidence

Use the existing Square integration setup and location mapping. The deployment owner can extend SQUARE_ALLOWED_SCOPES with APPOINTMENTS_READ, APPOINTMENTS_ALL_READ, APPOINTMENTS_BUSINESS_SETTINGS_READ and reauthorize only the desired scopes. Never silently upgrade existing grants. Verify seller plan/booking settings and actual Sandbox provider operations separately. A successful search is not a confirmed appointment. Seller-level booking writes need appropriate permissions and an eligible Square Appointments plan. The business profile may not support Sandbox operations; report a real refusal instead of claiming availability.

Run pnpm --filter @acme/app test, pnpm --filter medusa test:unit, pnpm typecheck and pnpm lint. Real PostgreSQL and Square Sandbox acceptance tests must cover manager vs cashier vs foreign merchant, revoked grant, pagination and malformed provider responses. Unit tests use injected provider doubles; no provider acceptance is asserted here. No deploy.

## Authority and remaining implementation

Modes are a proposed ownership contract, not a runtime toggle yet. Medusa-first preserves current Medusa order/inventory authority; Square can still be a payment/POS channel under that authority. Square-first requires a distinct checkout and order reconciliation implementation; hybrid must explicitly choose one authoritative owner per domain. Neither may switch a live business without a migration/reconciliation preview, owner approval and rollback plan.

| Lane | Required end-to-end work | Current boundary |
| --- | --- | --- |
| Catalog, inventory, orders, payments, locations | Reuse existing POS mapping, sync, signed inbox/outbox, reconciliation; implement Square-first checkout and inventory ownership | Existing Medusa-first sync, not a new Square-first checkout |
| Appointments | Service variation mapping, customer identity, calendar adapter, booking writes with idempotency and optimistic version, signed booking webhooks, replay and conflict handling, cancel policy, buyer vs seller access | Live read/search API only |
| Team/labor | Team profiles, job mapping, scheduled shifts/timecards, restricted staff calendar, event reconciliation | Permission inventory and bookable staff only |
| CRM | Existing Payload CRM plus explicit Square customer links and consent, scoped imports and sync | PR #125 dependency; not merged by this change |
| Loyalty/gift cards | Single points and stored-value ledger, Square or internal redemption, avoid double spend | Existing internal ledger and POS, Square loyalty extension pending |
| Subscriptions/invoices/vendors | Square plans and recurring physical orders, invoice/PO states, suppliers and reconciliation | Permission inventory only; no financial mutation |
| Broader Medusa | Rentals/resource holds, deposits/payment schedules, procurement, preorders/backorders, customization, warranties, digital goods, B2B, restaurants | Reuse PRs #124, #127, #129, #130, #131, #132, #149; no duplicate module |
| AI adaptation | Approved manifest -> generated branding/tokens, shared native/web/admin UI, catalog schema/content and capability-specific seed, preview/test, explicit provisioning, database markers and secrets | Strict manifest parser, no generator runtime or industry-specific deployment |
| Production | Separate verified production grant/config, real provider/device E2E, signed webhook replay, rollback | Existing Sandbox-only constraint unchanged |

A Square appointment must never also be independently booked in Payload; Square is sole scheduler for a Square-owned appointment. Internal scheduler remains for internal appointments. Persist remote ID, version, merchant/location and event identity with unique constraints. Use server-derived actor/customer mapping, not request-supplied merchant identifiers. No financial or appointment writes from an AI proposal. Keep signed-in concierge and guest checkout policies unchanged.

## Resources

- Square API reference: https://developer.squareup.com/reference/square
- OAuth scopes: https://developer.squareup.com/docs/oauth-api/square-permissions
- Bookings: https://developer.squareup.com/reference/square/bookings-api
- Search availability: https://developer.squareup.com/reference/square/bookings/search-availability
- Create booking permissions and plan: https://developer.squareup.com/reference/square/bookings/create-booking
- Team: https://developer.squareup.com/docs/team/overview
- Labor: https://developer.squareup.com/reference/square/labor-api
- Square webhooks: https://developer.squareup.com/docs/webhooks/overview
- Medusa recipes and modules: https://docs.medusajs.com/resources
- Better Auth: https://www.better-auth.com/docs
- AI SDK structured output: https://ai-sdk.dev/docs
- Payload: https://payloadcms.com/docs
- Expo Router: https://docs.expo.dev/router/introduction/
- Existing docs: ../BUSINESS-PROFILES.md, ../AUTH-CONTRACT.md, ../SQUARE-IN-PERSON-PAYMENTS.md, ../ATELIER_AI_CONCIERGE.md.
- Implementation skill: ../../internal/skills/universal-business-adaptation/SKILL.md (original project guidance).
