# Local delivery fulfillment (own drivers)

Status: built and tested on a real Medusa and Postgres. Courier services (Uber Direct, DoorDash Drive, Roadie) and parcel label services (Shippo, ShipStation) are not in this change: each needs a merchant account and API credentials that nobody on the project has, so none of them could be called, and an adapter tested only against a stand-in would claim more than was checked. The earlier Uber Direct work on this branch (commit `38d948bc`) stays in the branch history for when test credentials exist.

## What it does

- **Provider.** `own-driver_own-driver` is registered with Medusa's Fulfillment Module when `DELIVERY_OWN_DRIVER_ENABLED=true` (`apps/medusa/src/fulfillment-providers.ts`). Medusa's manual provider is always registered, so parcel and white-glove behave as before. `GET /admin/delivery-providers` reports which providers are on and the names of missing settings, never values.
- **Zones.** Local delivery is offered only where a delivery zone (the `delivery-slot` zones white-glove uses) covers the shipping address. The check runs in the `addShippingMethodToCart` validate hook (`src/workflows/hooks/white-glove-guard.ts`); an address outside every zone is refused at checkout with "Local delivery isn't available at this address. Choose parcel delivery instead."
- **Dispatch once.** The `order.placed` subscriber runs the `dispatch-delivery` workflow. Under a Locking Module lock (Postgres advisory locks) it reserves one `delivery_dispatch` row per order and own-driver shipping method, then creates the Medusa fulfillment with `createOrderFulfillmentWorkflow`. A replayed `order.placed` returns the existing row. If the fulfillment cannot be created, the dispatch records `fulfillment_failed` and staff retry it from the queue.
- **Drivers and capacity.** A driver has a display name, an active flag and `max_open_jobs` (default 4). Assigning a driver who already carries that many assigned or collected deliveries is refused.
- **Steps.** Assign, collected, delivered and cancelled are events on the dispatch timeline (`delivery_event`, unique event id per step). The state machine moves forward only (`src/modules/delivery-dispatch/states.ts`): a step sent twice is answered as a duplicate, and an older step arriving after a newer one is recorded as stale and changes nothing. Delivered requires proof: the recipient's name and a time with a UTC offset, not in the future, stored as UTC.
- **Medusa fulfillment and messages.** Collected runs `createOrderShipmentWorkflow`, delivered runs `markOrderFulfillmentAsDeliveredWorkflow`, and cancelled (only before collection) runs `cancelOrderFulfillmentWorkflow`. Medusa emits `shipment.created` and `delivery.created` from the first two, and the notification outbox subscriber (`src/subscribers/fulfillment-notification-capture.ts`) records "out for delivery" and "delivered" once per fulfillment.
- **Tracking.** The storefront's order tracker reads Medusa's fulfillment dates, so placed, packed, on its way and delivered follow the driver's steps with no storefront change. `GET /store/orders/:id/delivery-tracking` returns the finer timeline (driver assigned) to the customer who placed the order.
- **Admin screen.** Orders > Local delivery (`src/admin/routes/delivery/page.tsx`): provider status, the queue with filters, the open delivery with its timeline in the zone's time zone and the actions it allows, and the driver list with an add form and a rota switch. Built on `@acme/ui/html/host`, `@acme/ui/admin/table` and the POS page's compositions; state in one Zustand store per page.
- **Schema.** `src/modules/delivery-dispatch` and its migration for `delivery_dispatch`, `delivery_event` and `delivery_driver`.

## Not in this change

- Uber Direct, DoorDash Drive, Roadie: courier quotes, booking, signed webhooks and cancellation fees. No merchant account or test credentials exist.
- Shippo and ShipStation: parcel and return labels. No account or credentials exist.
- Provider sandbox calls of any kind, browser runs and device runs.

## Tests

- Unit (`apps/medusa/src/__tests__/delivery-fulfillment.unit.spec.ts`): provider gating, the state machine, proof parsing, and the admin screen's action, timeline and time-zone helpers.
- HTTP integration on real Postgres (`apps/medusa/integration-tests/http/delivery-fulfillment.spec.ts`): provider report with parcel untouched; zone refusal at checkout; one dispatch per order under replay; the driver limit; collected and delivered moving Medusa's fulfillment; duplicate and stale steps; outbox rows for "out for delivery" and "delivered"; the customer tracking view and its sign-in requirement; cancel before collection and refusal after.

Run: `pnpm --filter medusa test` with `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` set.

## Skills and sources

`no-ai-slop`, `design:ux-copy` (screen and error wording), `verification-before-completion`. Medusa documentation (via the Medusa docs MCP): Fulfillment Module events (`shipment.created`, `delivery.created`), `createOrderShipmentWorkflow`, `markOrderFulfillmentAsDeliveredWorkflow`, and `additional_data` reaching a provider's `createFulfillment`.
