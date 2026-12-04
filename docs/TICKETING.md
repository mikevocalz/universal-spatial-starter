# Ticketing and box office

**Status: backend built.** The web storefront does not yet expose event discovery or booking screens; the storefront API and box-office routes share one capacity count in Postgres. The admin and register screens belong to the Square POS admin UI work. Square takes box-office card payments, Sandbox only. The code is in [`apps/medusa/src/modules/ticketing`](../apps/medusa/src/modules/ticketing), with the flows in `apps/medusa/src/box-office.ts`, `apps/medusa/src/ticketing-online.ts` and `apps/medusa/src/ticketing-catalog.ts`. Every route and response type is in [`packages/commerce/ticketing/contract.ts`](../packages/commerce/ticketing/contract.ts) (`@acme/commerce/ticketing`), which the Medusa routes are typed against.

## How it follows Medusa's recipe

The module follows Medusa's [ticket booking recipe](https://docs.medusajs.com/resources/recipes/ticket-booking) and its [worked example](https://docs.medusajs.com/resources/recipes/ticket-booking/example), so a future dedicated Medusa ticketing module can take over the same links:

| Recipe step | Here |
| --- | --- |
| 2b, data models (Venue, VenueRow, TicketProduct, TicketProductVariant, TicketPurchase) | `ticketing_venue`, `ticketing_section` and `ticketing_seat` (rows become sections with numbered seats), `ticketing_event` and `ticketing_session` (the recipe's product and its dates), `ticketing_ticket_type`, and `ticketing_hold` with `ticketing_reservation` and `ticketing_credential` (the purchase) |
| 2c, service from `MedusaService` | `TicketingModuleService`, CRUD for the catalogue side |
| 3a to 3c, links to Product, ProductVariant and Order | `src/links/ticketing-event-product.ts`, `ticketing-type-variant.ts`, `ticketing-hold-order.ts` |
| 10, `addToCartWorkflow` validate hook | `assertTicketLines`, called from `src/workflows/hooks/sales-channel-guard.ts` (a hook takes one handler) |
| 11, complete the cart with tickets, once | `confirmCartTickets` in the `completeCartWorkflow` validate hook (`white-glove-guard.ts`), then the `order.placed` subscriber `src/subscribers/ticketing-order.ts` |
| 13, QR code and verify route | Signed QR payloads (`credentials.ts`) and `POST /admin/ticketing/admissions` |

Two choices differ from the example:

- **Capacity is counted in the ticketing tables, not in Medusa inventory.** A hold has to lapse after a few minutes and a seat must never sell twice across channels, so every sale locks its session row (`SELECT ... FOR UPDATE`), counts live reservations and writes in one transaction. A partial unique index on `(session_id, seat_id)` backs this for reserved seats. Ticket variants have `manage_inventory: false`, and nothing is counted in Square.
- **Ticket variants have no shipping profile and no inventory item,** so Medusa's cart marks their lines as not needing shipping (`@medusajs/core-flows` `dist/cart/utils/prepare-line-item-data.js`).

## Sale flows

**Box office through a Square POS cart.** Staff add tickets to a Square POS cart with `POST /admin/ticketing/holds { cart_id, ... }`. The cart must have been created through `POST /admin/square-pos/carts` by the same organization; any other cart answers 404. The POS checkout (`POST /admin/square-pos/checkouts`, Square POS work) takes split tenders through the merchant's Square binding and completes the cart, and the same hook and subscriber as online sell the tickets.

**Box office, tickets only.** Staff hold tickets (and add-ons) for the buyer, take the card with Square's Web Payments SDK, Mobile Payments SDK or a Terminal checkout, and send the resulting `source_id`:

1. `POST /admin/ticketing/holds` holds the tickets for 10 minutes at server-side prices from Medusa's Pricing Module.
2. `POST /admin/ticketing/holds/:id/checkout` charges Square with the hold id as `reference_id`, then reads the payment back with GetPayment. Tickets are issued only for a `COMPLETED` payment whose amount, currency, location and reference match the hold. A declined, authorised-only or mismatched payment issues nothing; a completed mismatch is refunded.
3. In one transaction the hold is confirmed and the payment recorded (unique per hold and per Square payment id). The Medusa order is created once: it is looked up by `metadata.ticketing_hold_id` first, so a retry after a crash finds it. The `expire-ticket-holds` job finishes any paid sale left without an order.
4. One credential per ticket is issued and a `ticketing_delivery` row queued in the same transaction.

**Online API.** `GET /store/ticketing/sessions/:id/availability` shows how many tickets can actually be booked, including zero for sessions that are cancelled or whose sales have closed. `POST /store/ticketing/holds` holds the tickets for 15 minutes and adds them to the cart. Checkout runs as usual through Stripe; the cart's validate hook confirms the hold before payment and the compensation puts it back if payment fails. On `order.placed` the tickets are sold, credentials issued and delivery queued.

Both flows call the same `holdTickets`, so online and box-office sales never sell the same place twice.

## Ticket types, add-ons, upgrades, refunds

- **Types:** `general_admission`, `vip`, `comp` (price 0) and `group` (`admits` people on one ticket). `allotment` caps people per type; the session's `capacity` and each section's capacity cap the total.
- **Add-ons:** parking, coat check, merchandise, food and drink are ordinary Medusa products with their own stock. `ticketing_add_on` says which event offers them.
- **Upgrades:** `POST /admin/ticketing/upgrades` holds the better ticket at the price difference. Paying it revokes the old credential and returns its place to sale. Only types listed in the source type's `upgrade_to` are allowed.
- **Refunds:** `POST /admin/ticketing/refunds` refunds through Square (box office) or Medusa's `refundPaymentWorkflow` (online), then revokes the credentials. `refund_policy` decides what happens to the place: `restock` returns it to sale, `no_restock` keeps it out, `non_refundable` refuses the refund. A ticket that has been used to enter cannot be refunded.

## Catalogue, promoters and lists

Staff manage venues (`/admin/ticketing/venues`), events (`/admin/ticketing/events`, each creating its Medusa product), sessions (`POST /admin/ticketing/events/:id/sessions`, `POST /admin/ticketing/sessions/:id`) and ticket types (`POST /admin/ticketing/sessions/:id/ticket-types`, `POST /admin/ticketing/ticket-types/:id`, whose `price_minor` writes the variant's price) without the seed. A session's capacity and a type's allotment cannot drop below what is sold and held.

`GET /admin/ticketing/sessions/:id/seats` returns the seat map (available, held, sold); `GET /admin/ticketing/sessions/:id/attendees` the credentials with holder email and admission time; `GET /admin/ticketing/sales` the confirmed sales by session, channel, staff member or promoter.

A promoter (`/admin/ticketing/promoters`) has a tracking code and an optional commission in basis points. A store hold with `promoter_code`, or a box-office hold with `promoter_id`, credits the sale to them, and `group_by=promoter` reports their sales and commission. Nothing is paid out.

## Errors

Errors use Medusa's body, `{ type, message }`, with a `code` for domain reasons (`TicketingErrorCode` in the contract): for example `{ "type": "not_allowed", "code": "hold_expired", "message": "This hold has run out and no card was charged. Start the sale again." }`.

## Admission

A QR payload is `ATQ1.<key id>.<claims>.<signature>`, HMAC-SHA256 over the claims (credential, session, business) with a key from `TICKETING_CREDENTIAL_KEYS`. `POST /admin/ticketing/admissions { payload, session_id? }` admits a ticket once with `UPDATE ... WHERE status = 'active'`. Forged or edited codes, codes signed with an unknown key, another business's codes, used, refunded and replaced tickets, and tickets for another or an ended session are refused with a reason the door staff can read.

## Businesses and staff

Every ticketing row carries `business_id`, the Payload organization id the Square binding uses. A staff member's business is the organization of their Square point-of-sale role (`square_pos_staff`, read by `posStaffOrganization` in `apps/medusa/src/square-box-office.ts`), the same row the POS routes check. Staff with no role, or roles in several organizations, get 403 `business_not_assigned` on every ticketing route. Each route filters by the staff member's business and answers another business's records with 404. In the database, composite foreign keys `(parent_id, business_id)` refuse a row whose business differs from its parent's.

## Reports

`GET /admin/ticketing/reports?group_by=event|venue|staff|location|channel|promoter&from=&to=` returns tickets sold, refunded and admitted, people, and gross and refunded amounts in minor units, for confirmed sales only.

## Delivery

Issued tickets are emailed through Resend. `src/modules/ticket-delivery-email` registers the sender under `TICKET_DELIVERY_SENDER` (`src/modules/ticketing/delivery.ts`) when `RESEND_API_KEY` and `BUSINESS_NOTIFICATION_EMAIL_FROM` are set; the `dispatch-ticket-deliveries` job then sends one email per sale listing each ticket and its signed code, retrying up to eight times, with the delivery id as the Resend idempotency key. Without those settings deliveries wait in `ticketing_delivery` and the job reports how many are waiting.

## Seed: the ATELIER showroom

```bash
pnpm --filter medusa seed               # region, channels
pnpm --filter medusa seed:ticketing     # the showroom events
```

The ATELIER Showroom Exhibition Hall, with a 120-person gallery floor and 30 numbered runway seats (rows A to C), hosts a spring collection launch, a design exhibition, a private designer showcase, a VIP evening and an upholstery workshop, each with one session two to six weeks after the first seed run. The seed also creates the ATELIER Box Office sales channel, the ATELIER Showroom stock location, and parking, coat check, a canvas tote and champagne as add-ons. Set `TICKETING_SEED_BUSINESS_ID` (default `atelier`) and give staff users the same `business_id` in their metadata.

## Square

Card payments on the tickets-only path go through the `BoxOfficePayments` interface (`square-payments.ts`): locationId, charge, retrieve and refund. The app uses `squareBoxOfficePayments` (`src/square-box-office.ts`): the business's active Square binding, its first mapped location, and the POS's Square client, which gets the merchant's OAuth token from Payload's Square host. Without a Square client, card sales answer `square_not_connected`. The app never reads a Square token from the environment. Tests register a stand-in under `ticketingBoxOfficePayments` (`BOX_OFFICE_PAYMENTS`).

A sale of comps only (total 0) takes no payment: the hold is confirmed and the order created without a payment collection.

## Tests

| Command | What it runs | Label |
| --- | --- | --- |
| `pnpm --filter medusa test` without `DB_HOST` | QR signing and key rotation, payment matching, the Square client with a stand-in fetch | mocked |
| `DB_HOST=... pnpm --filter medusa test` | `integration-tests/http/ticketing.spec.ts`: 20 holds racing for the last place and for one seat, hold expiry and the sweep, no ticket on a declined or unverified payment, one order per paid hold under repeated and concurrent checkout, crash recovery, refunds per policy, admission reuse and forgery, upgrades, cross-business denial at the API and in the database, reports, the online checkout and its compensation | real Postgres, Square mocked |
| `DB_HOST=... apps/medusa/scripts/ticketing-sandbox-acceptance.sh` | `integration-tests/sandbox/ticketing-square.spec.ts`, through `squareBoxOfficePayments` with the Keychain Sandbox token registered as the Square client: a Sandbox card charged, read back from Square and refunded; a declined Sandbox card issues nothing | Square Sandbox |

## Not built

- Customer event discovery and booking screens on the storefront.
- Admin and register screens (Events & Ticketing, the box-office register, the door scanner): the Square POS admin UI work, against the contract.
- A QR image in the ticket email: the email carries the signed code as text.

[Back to the docs index](README.md)
