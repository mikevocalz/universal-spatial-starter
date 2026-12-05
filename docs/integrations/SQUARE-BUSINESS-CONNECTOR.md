# Square Business Connector and Universal Spatial Starter adaptation

ATELIER is a reference business, not a hardcoded industry. One deployment, one business, separate Payload and Medusa databases. Preserve the existing Better Auth Square grant, private schema, POS/sync engine, Stripe and RevenueCat. No second OAuth flow, shared merchant token, Redis requirement or duplicate checkout.

## This change

- Manager-only GET /admin/square-business?location_id=...&resource=capabilities|booking-settings|bookable-staff|appointments. Appointments requires start and end ISO timestamps; staff and appointment lists accept cursor. Returns minimal operational fields, not contact details or tokens.
- The same GET endpoint also supports bookable-services, team-members, published-shifts (start/end), subscriptions, invoices, loyalty-program and vendors. Vendor reads are merchant-wide and manager-only; all other operational reads are constrained to the mapped location or return only location-relevant fields. No contact, card, wage or private shift-note data is returned. Service discovery exposes variation identifiers, versions and duration, not unresolved location pricing. All paginated list resources accept cursor.
- POST /admin/square-business searches availability with location_id, start, end, service_variation_id and optional team_member_ids. No reservation or charge.
- Existing mapped location and active merchant binding determine identity. POS manage_staff permission required. The token broker requests the precise scopes; provider failure never falls back to an internal calendar.
- Sandbox only, Square API 2026-11-18, following existing connector. Scope report is permission evidence, not proof of provider plan or readiness.
- packages/app/business/adaptation.ts validates a versioned AI-generated proposal. It rejects unknown keys, unsupported modules, arbitrary routes, credentials, inconsistent ownership and missing prerequisites. It generates a preview of existing BUSINESS_* settings. Branding and ownership are proposals, not applied settings. No LLM call or automatic provisioning in this change.

## Setup and evidence

Use the existing Square integration setup and location mapping. The deployment owner can extend SQUARE_ALLOWED_SCOPES with APPOINTMENTS_READ, APPOINTMENTS_ALL_READ, APPOINTMENTS_BUSINESS_SETTINGS_READ and reauthorize only the desired scopes. For optional discovery, the scope inventory also lists ITEMS_READ, EMPLOYEES_READ, TIMECARDS_READ, SUBSCRIPTIONS_READ, INVOICES_READ, LOYALTY_READ and VENDOR_READ. These are not automatically requested. Never silently upgrade existing grants. Verify seller plan/booking settings and actual Sandbox provider operations separately. A successful search is not a confirmed appointment. Seller-level booking writes need appropriate permissions and an eligible Square Appointments plan. The business profile may not support Sandbox operations; report a real refusal instead of claiming availability.

Run pnpm --filter @acme/app test, pnpm --filter medusa test:unit, pnpm typecheck and pnpm lint. Real PostgreSQL and Square Sandbox acceptance tests must cover manager vs cashier vs foreign merchant, revoked grant, pagination and malformed provider responses. Unit tests use injected provider doubles; no provider acceptance is asserted here. No deploy.

## Authority and remaining implementation

Modes are a proposed ownership contract, not a runtime toggle yet. Medusa-first preserves current Medusa order/inventory authority; Square can still be a payment/POS channel under that authority. Square-first requires a distinct checkout and order reconciliation implementation; hybrid must explicitly choose one authoritative owner per domain. Neither may switch a live business without a migration/reconciliation preview, owner approval and rollback plan.

| Lane | Required end-to-end work | Current boundary |
| --- | --- | --- |
| Catalog, inventory, orders, payments, locations | Reuse existing POS mapping, sync, signed inbox/outbox, reconciliation; implement Square-first checkout and inventory ownership | Existing Medusa-first sync, not a new Square-first checkout |
| Appointments | Service variation mapping, customer identity, calendar adapter, booking writes with idempotency and optimistic version, signed booking webhooks, replay and conflict handling, cancel policy, buyer vs seller access | Live read/search API only |
| Team/labor | Team profiles, job mapping, scheduled shifts/timecards, restricted staff calendar, event reconciliation | Bookable staff, team member and published-shift reads; no writes or internal staff synchronization |
| CRM | Existing Payload CRM plus explicit Square customer links and consent, scoped imports and sync | PR #125 dependency; not merged by this change |
| Loyalty/gift cards | Single points and stored-value ledger, Square or internal redemption, avoid double spend | Existing internal ledger and POS, Square loyalty-program discovery; earn/redeem integration pending |
| Subscriptions/invoices/vendors | Square plans and recurring physical orders, invoice/PO states, suppliers and reconciliation | Location-scoped subscription/invoice reads, merchant vendor summaries; no financial mutation or supplier synchronization |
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

## Further official resources

- Service discovery: https://developer.squareup.com/docs/bookings-api/use-the-api
- Published shifts: https://developer.squareup.com/docs/labor-api/retrieve-scheduled-shifts
- Subscriptions: https://developer.squareup.com/reference/square/subscriptions/search-subscriptions
- Invoices: https://developer.squareup.com/reference/square/invoices-api/list-invoices
- Loyalty programs: https://developer.squareup.com/docs/loyalty-api/loyalty-programs
- Vendors: https://developer.squareup.com/reference/square/vendors-api

Skills consulted for this change: repository domain-modeling (per-domain authority and proposal vs deployment terminology), Vercel AI SDK (structured output boundary), auth (reuse server authorization), and backend (preserve existing services and failure boundaries). See the project skill for the additional mandatory implementation and verification lanes. No UI/device skills are claimed as executed in this backend-only change.

## Catalog, asset storage and the two calendars

ATELIER's 50 seeded furniture products and 119 variants plus Material samples (10 variants at $5 each) are the demo catalog. See [exact import preview](ATELIER-SQUARE-IMPORT-PREVIEW.md). Use the existing Square synchronization engine, not a parallel catalog store. The current Square-owned import maps pre-existing Medusa variants by SKU and reports unknown variations as conflicts; it does not create missing Medusa products. Complete a preview-and-apply importer for new items/variants, including category, service type, price, modifiers, per-location availability and media references, with stable external-ID links. Export the Medusa catalog in Medusa-owned mode using the existing workflow. Resolve SKU/version/location conflicts and verify both storefront and register before claiming full catalog parity. Do not apply demo stock counts to a real merchant. Live Square imports require an explicitly reviewed merchant/location and exact payload; the current starter is Sandbox-only.

### Bunny asset delivery

Reuse Payload's existing `storage/bunnyMedia.ts` and `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL`. Existing media and GLB hooks and content seed support photographs, heroes, swatches and approved models, with bundled fallbacks. Complete the asset audit across storefront/editorial/CRM/native and move all owned publishable content into business-specific public storage/pull zones; migrate missing CDN-backed records without replacing a merchant's customized content. Keep credentials server-only, use versioned keys, responsive transformations and cache invalidation, test all file paths and offline fallback. Do not expose private avatar originals, invoices, contracts, identity files, consultation notes or documents through a public pull zone. Add separate private storage/origin with no unauthenticated public path; authorize owner/staff on every request, return short-lived signed URLs only after ACL checks, scan and validate uploads, and test revocation. New avatar/document upload collections and the production migration are still required. Bunny storage/CDN must be provisioned and verified with the merchant's authorized zone credentials; no zone is created by this PR.

References: https://docs.bunny.net/reference/storage-api ; https://docs.bunny.net/docs/cdn-token-authentication ; https://docs.bunny.net/docs/storage ; https://developer.squareup.com/reference/square/catalog-api .

### Appointment calendars

The existing Payload consultation slots remain a single canonical record for an internal appointment. The existing business/admin ConsultationCalendar and the customer's authenticated `/consultation-slots/mine` must project the same booking. This change adds a marked month grid with per-day filtering in the shared customer/advisor Consultations screen; the existing admin calendar remains intact. Square-owned appointments need a linked canonical provider record, booking writes and signed webhooks before appearing in both views. A date change or cancellation must update both views, not create a second reservation. Staff only see authorized locations/resources; customers see their own appointments. Use the same shared calendar UI, time zone and DST-safe date logic. Current personal calendar endpoint returns up to 100 upcoming/recent records; complete range-based pagination before large deployments. External calendars: optional Apple Calendar, Google Calendar and Outlook invitations or explicit OAuth connection, owner-selected business calendar, idempotent stable appointment UID, update/cancel events and retryable outbox. No external calendars or customer identities are modified by this PR. See https://docs.expo.dev/versions/latest/sdk/calendar/ and https://developers.google.com/workspace/calendar/api/guides/overview and https://learn.microsoft.com/en-us/graph/api/resources/calendar .

### Staff cancellation pilot

`POST /admin/square-business/cancel-appointment` is off by default. The Sandbox-only pilot requires explicit deployment opt-in (`SQUARE_SANDBOX_APPOINTMENT_CANCELLATION=1`), an authenticated manager at the mapped location, an Appointments Plus/Premium seller, and seller booking-read and booking-write scopes. Body: `location_id`, `booking_id` and the last observed integer `booking_version`. It checks the Square booking's ID/location and version before writing, submits that version and a stable request key, and returns only the booking ID, location, version and status. An already-cancelled booking is a no-op. Refresh on a conflict. This route does not cancel a separate local consultation or update either calendar. Configure and validate provider webhooks and canonical calendar projection before enabling the pilot. No production mutations, customer mapping, creation or rescheduling are covered.

Official Square API: https://developer.squareup.com/reference/square/bookings-api/cancel-booking .

### Staff reschedule pilot

`POST /admin/square-business/reschedule-appointment` is a separate, off-by-default Square Sandbox operation. It requires explicit deployment opt-in (`SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE=1`), the same manager/merchant/booking permissions as cancellation, and `location_id`, `booking_id`, the last observed `booking_version` and a future offset-qualified `start_at`. This pilot only moves an active, future, single-segment appointment to a time offered by Square for the same staff member, service, duration and version at the same location. It sends only the normalized time and booking version, with a stable request key. Availability is a precheck, not a reservation. Square still handles the write and a changed booking requires a refresh. An appointment already at the requested time is a no-op. No independent calendar or local booking is created or changed. Signed webhooks and canonical projections into the customer and staff calendars remain separate prerequisites before enabling the pilot.

Official references: [Update Booking](https://developer.squareup.com/reference/square/bookings-api/update-booking), [Search Availability](https://developer.squareup.com/reference/square/bookings/search-availability), and [Booking](https://developer.squareup.com/reference/square/objects/Booking), API version 2026-11-18.

### Creating an appointment: identity prerequisite

The Square order-sync `customer_id` mapping is an email-matched convenience and is not booking authority. A separate server-only resolver uses explicit customer consent on the same active Sandbox merchant binding and a connected location with an active manager. It refuses expired or revoked consent, disconnected bindings, provider tombstones, deleted local customers and mismatched IDs. Existing customers have no booking consent by default. No Square customer IDs or consent references are sent to the browser.

The new columns are intentionally not populated by order sync and there is no enrollment or create-appointment endpoint. A future authenticated enrollment flow needs authoritative evidence tying the exact merchant's Square contact to the requesting customer, explicit appointment consent, a revocation route and audit records. Matching contact emails, a staff-entered ID, an imported customer ID or a successful Square API read alone do not prove this. Before a provider write, also add a fresh scope/consent check, exact availability validation, a durable idempotency key, and signed webhook reconciliation for both calendars. This migration contains no backfill and makes no provider calls.

### Signed appointment notification intake (Sandbox, off by default)

The existing `POST /hooks/square-sync` verifies Square's signature using the exact configured HTTPS subscription URL and original request bytes. With `SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE=1`, it accepts the pinned 2026-11-18 `booking.created` and `booking.updated` shapes. Only a matching active Sandbox merchant binding and mapped location can retain a notification. Events predating that connection or mapping are ignored. Other booking event types and disabled intake are acknowledged and discarded rather than stored through the general sync path.

Only the normalized event ID, merchant, location, time, booking ID, version and status are retained; customer IDs, notes and service assignments are not stored. Exact normalized retries for the same binding increment the duplicate counter; a conflicting event-ID payload or an old binding cannot replace the original row. Stored records are not eligible for POS replay, and nothing updates a booking or any calendar. The future reconciliation worker must re-read the exact scoped Square booking, validate consent, reject stale versions and handle both calendars idempotently. Do not enable bookings or register a live subscription on the strength of this intake alone.

Official references: [signature validation](https://developer.squareup.com/docs/webhooks/step3validate), [booking.created](https://developer.squareup.com/reference/square/bookings-api/webhooks/booking.created), and [booking.updated](https://developer.squareup.com/reference/square/bookings-api/webhooks/booking.updated).

### Booking-to-calendar reconciliation preview

An internal, opt-in-only planner describes changes to the existing business consultation view and, only with current customer consent, the account's personal consultation view. A trusted caller must supply the exact authorized Sandbox scope, a hint from signed intake, a fresh booking read from that same merchant and location, and an authoritative checkpoint. There is deliberately no HTTP endpoint, DB writer, or provider client in this planner. A single booking UID survives reschedules in both views; operation-specific keys are deterministic. Older readbacks, conflicting equal versions, changed ownership, and mismatched binding/location all fail closed. Cancellation proposes removal of existing projections, not another reservation. Revocation can remove the personal proposal without altering business state; reenrollment requires a distinct proof and cannot silently assign the booking to a different customer.

Do not persist a preview or advance its checkpoint without committing the shared canonical appointment and its outbox intents atomically. The actual projection adapter must retain and revoke authenticated customer access regardless of provider availability. The planner does not prove a personal or business external calendar connection, enroll customer consent, invoke Square, or send any calendar changes. The Square rollout remains off.

The internal `readBookingCalendarPreviewSource` shell is separately off by default (`SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW=1`). It uses only the sanitized signed inbox row as the booking selector. It rechecks active manager, exact Sandbox binding, mapped location and intake row both before and after the provider read. The existing seller token broker requests only appointment-read scopes; the reader only makes the fixed [Square Sandbox Retrieve Booking](https://developer.squareup.com/reference/square/bookings-api/retrieve-booking) GET. Wrong booking/location/explicit merchant, stale provider revision and conflicting same-version status do not reach the planner. Customer identity is held only in the internal result for a future consent lookup; notes, staff IDs, original provider payload and credentials are not returned. This is not an exposed endpoint or a scheduler, and no calendar projection, canonical checkpoint, or service enrollment is enabled.
