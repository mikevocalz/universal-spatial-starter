# Ticketing and box office

**Status: backend built, admin and register screens not built.** Medusa sells event tickets online and at the box office from one capacity count in Postgres. Square takes box-office card payments, Sandbox only. The code is in [`apps/medusa/src/modules/ticketing`](../apps/medusa/src/modules/ticketing), with the flows in `apps/medusa/src/box-office.ts` and `apps/medusa/src/ticketing-online.ts`.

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

**Box office.** Staff hold tickets (and add-ons) for the buyer, take the card with Square's Web Payments SDK, Mobile Payments SDK or a Terminal checkout, and send the resulting `source_id`:

1. `POST /admin/ticketing/holds` holds the tickets for 10 minutes at server-side prices from Medusa's Pricing Module.
2. `POST /admin/ticketing/holds/:id/checkout` charges Square with the hold id as `reference_id`, then reads the payment back with GetPayment. Tickets are issued only for a `COMPLETED` payment whose amount, currency, location and reference match the hold. A declined, authorised-only or mismatched payment issues nothing; a completed mismatch is refunded.
3. In one transaction the hold is confirmed and the payment recorded (unique per hold and per Square payment id). The Medusa order is created once: it is looked up by `metadata.ticketing_hold_id` first, so a retry after a crash finds it. The `expire-ticket-holds` job finishes any paid sale left without an order.
4. One credential per ticket is issued and a `ticketing_delivery` row queued in the same transaction.

**Online.** `POST /store/ticketing/holds` holds the tickets for 15 minutes and adds them to the cart. Checkout runs as usual through Stripe; the cart's validate hook confirms the hold before payment and the compensation puts it back if payment fails. On `order.placed` the tickets are sold, credentials issued and delivery queued.

Both flows call the same `holdTickets`, so online and box-office sales never sell the same place twice.

## Ticket types, add-ons, upgrades, refunds

- **Types:** `general_admission`, `vip`, `comp` (price 0) and `group` (`admits` people on one ticket). `allotment` caps people per type; the session's `capacity` and each section's capacity cap the total.
- **Add-ons:** parking, coat check, merchandise, food and drink are ordinary Medusa products with their own stock. `ticketing_add_on` says which event offers them.
- **Upgrades:** `POST /admin/ticketing/upgrades` holds the better ticket at the price difference. Paying it revokes the old credential and returns its place to sale. Only types listed in the source type's `upgrade_to` are allowed.
- **Refunds:** `POST /admin/ticketing/refunds` refunds through Square (box office) or Medusa's `refundPaymentWorkflow` (online), then revokes the credentials. `refund_policy` decides what happens to the place: `restock` returns it to sale, `no_restock` keeps it out, `non_refundable` refuses the refund. A ticket that has been used to enter cannot be refunded.

## Admission

A QR payload is `ATQ1.<key id>.<claims>.<signature>`, HMAC-SHA256 over the claims (credential, session, business) with a key from `TICKETING_CREDENTIAL_KEYS`. `POST /admin/ticketing/admissions { payload, session_id? }` admits a ticket once with `UPDATE ... WHERE status = 'active'`. Forged or edited codes, codes signed with an unknown key, another business's codes, used, refunded and replaced tickets, and tickets for another or an ended session are refused with a reason the door staff can read.

## Businesses and staff

Every ticketing row carries `business_id`, the Payload organization id the Square binding uses. A staff member's business is `business_id` in their Medusa user's metadata; staff without one get 403 on every ticketing route. Each route filters by the staff member's business and answers another business's records with 404. In the database, composite foreign keys `(parent_id, business_id)` refuse a row whose business differs from its parent's.

## Reports

`GET /admin/ticketing/reports?group_by=event|venue|staff|location|channel&from=&to=` returns tickets sold, refunded and admitted, people, and gross and refunded amounts in minor units, for confirmed sales only.

## Delivery

Main has no transactional email path in Medusa. Deliveries wait in `ticketing_delivery` until a sender is registered in the container under `TICKET_DELIVERY_SENDER` (`src/modules/ticketing/delivery.ts`); the `dispatch-ticket-deliveries` job then sends each one with its QR payloads, retrying up to eight times. The transactional messaging work registers that sender.

## Seed: the ATELIER showroom

```bash
pnpm --filter medusa seed               # region, channels
pnpm --filter medusa seed:ticketing     # the showroom events
```

The ATELIER Showroom Exhibition Hall, with a 120-person gallery floor and 30 numbered runway seats (rows A to C), hosts a spring collection launch, a design exhibition, a private designer showcase, a VIP evening and an upholstery workshop, each with one session two to six weeks after the first seed run. The seed also creates the ATELIER Box Office sales channel, the ATELIER Showroom stock location, and parking, coat check, a canvas tote and champagne as add-ons. Set `TICKETING_SEED_BUSINESS_ID` (default `atelier`) and give staff users the same `business_id` in their metadata.

## Square

Card payments go through `BoxOfficePayments` (`square-payments.ts`), implemented over Square's CreatePayment, GetPayment and RefundPayment against the Sandbox only. Medusa cannot read a business's Square OAuth token from Payload yet, so a local box office uses the Sandbox seller in `SQUARE_SANDBOX_ACCESS_TOKEN` and `SQUARE_SANDBOX_LOCATION_ID` for the one business in `TICKETING_SANDBOX_BUSINESS_ID`. Those variables are ignored whenever the environment is strict, so production refuses card sales until the token bridge exists.

## Tests

| Command | What it runs | Label |
| --- | --- | --- |
| `pnpm --filter medusa test` without `DB_HOST` | QR signing and key rotation, payment matching, the Square client with a stand-in fetch | mocked |
| `DB_HOST=... pnpm --filter medusa test` | `integration-tests/http/ticketing.spec.ts`: 20 holds racing for the last place and for one seat, hold expiry and the sweep, no ticket on a declined or unverified payment, one order per paid hold under repeated and concurrent checkout, crash recovery, refunds per policy, admission reuse and forgery, upgrades, cross-business denial at the API and in the database, reports, the online checkout and its compensation | real Postgres, Square mocked |
| `DB_HOST=... apps/medusa/scripts/ticketing-sandbox-acceptance.sh` | `integration-tests/sandbox/ticketing-square.spec.ts`: a Sandbox card charged, read back from Square and refunded; a declined Sandbox card issues nothing | Square Sandbox |

## Not built

- Admin and register screens (Events & Ticketing, the box-office register, the door scanner). The routes above are what they will call.
- Reading a business's Square OAuth token from Payload in Medusa, and the shared Square payment routes.
- The delivery sender (transactional messaging).

[Back to the docs index](README.md)
