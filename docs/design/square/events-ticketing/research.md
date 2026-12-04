# Events & Ticketing: research

Covers the Medusa admin route `/app/ticketing`: Events, Venues, Sales, Box office, Admissions, Attendees, Promoters and Reports. The routes it calls are in `packages/commerce/ticketing/contract.ts`; the backend is described in `docs/TICKETING.md`.

## Who uses it

**The showroom events manager.** Plans the ATELIER calendar: a spring collection launch, a design exhibition, a private designer showcase, a VIP evening, an upholstery workshop. Sets up the exhibition hall once (a 120-person gallery floor, 30 numbered runway seats in rows A to C), then for each event adds sessions, ticket types (general admission, VIP, comp, group) with a price and an allotment, which types upgrade to which, and the add-ons sold with it (parking, coat check, the canvas tote, champagne). Before and after an event they read sales by channel and promoter, and the report by event or venue. They work at a desk on a laptop, have time, and care that the numbers match what Square and Medusa recorded.

**Door staff at the hall entrance.** Hold a laptop or tablet with a USB or Bluetooth 2D scanner that types the QR payload followed by Enter (a keyboard wedge). They scan one guest after another, often in a queue, in a dim room, and need a yes or no they can read from a step away, plus a reason a guest can be told: "already admitted at 19:02", "this ticket is for the 4 pm session". They never use a mouse between scans. When the scanner misreads they type the code from the ticket.

**Box office staff at the counter.** Sell to walk-ins: pick the event and session, the ticket types, seats on the runway, take an email for the receipt, credit a promoter if the guest came through one, hold the places, take the card, and hand over the tickets. The hold lasts 10 minutes (`BOX_OFFICE_HOLD_SECONDS`), so they need to see the time left. They also handle upgrades (a guest moving to VIP on the night) and refunds.

## Shipped references (Mobbin)

| App | Screen | What we took |
|---|---|---|
| Klook Merchant | [Event list with ID, title, city, status, action](https://mobbin.com/screens/b4cb4bf7-28ee-4048-815e-76477b5aaf8e) | The event list as a plain table: title, status as a word on a chip, one "Manage" action per row, "Create event" as the page's single primary button. |
| Klook Merchant | [Create event, grouped settings with a section index](https://mobbin.com/screens/9432ed3c-5d6c-4d0c-9458-f0a789f3afa1) | The create form in titled groups (basics, venue), required fields marked, Save at the end. We keep it to one short form because the contract creates an event with five fields. |
| Meetup | [Network events table with filter chips and export](https://mobbin.com/screens/6c4c07bd-3086-4562-81e0-d03089799079) | Filters above the table (status, date) rather than in a side panel; the filtered count is announced. |
| Meetup | [Attendees: search, counts by check-in state, rows with a "Checked in" chip](https://mobbin.com/screens/9a3ff245-53c8-438f-a888-592368b836d3) | Attendees as search plus a status filter (all, not admitted, admitted, revoked) and a status chip per row. Our rows carry email, ticket type, seat and order instead of avatars. |
| Luma | [Check-in scanner with "Checked in." confirmation and going count](https://mobbin.com/screens/fc3826ca-0719-4e8f-a59e-c7c0c798641a) | One large, short confirmation after each scan, and the session's count under the scanner. Luma uses the camera; the showroom uses a keyboard-wedge scanner, so our scanner is a text field that keeps focus. |
| Luma | [Event page: tickets listed with price, registration and capacity](https://mobbin.com/screens/fa3d2cd8-fcfc-42ef-8216-b54518be5cf7) | Ticket types as a list of name, price and a state word, capacity shown next to them. |
| Sweatpals | [Event analytics: ticket sales, capacity taken vs remaining, check-in](https://mobbin.com/screens/6f0e80ad-7587-43f0-a41a-07ecb1318059) | Capacity as "taken of total" and check-in as "admitted of sold". We show these as numbers in the event detail, without the donut charts. |
| Square Dashboard | [Item sales report: gross, net, count, then a table with a totals row](https://mobbin.com/screens/7741359d-bee6-4ffa-bc2e-fbebaddb4281) | Reports as a grouped table with a bold totals row at the bottom and money right-aligned in tabular figures. |
| SeatGeek | [Seat map with sections, rows and available seats](https://mobbin.com/screens/e4d85167-1e55-4db5-8e04-3333d582bf9d) | Seats drawn in rows inside their section, chosen seats summarised beside the map ("Row A, seat 3"). Our map has no prices on the seats: a ticket type sets the price. |
| Calendly | [Event types list with per-type actions and a primary Create](https://mobbin.com/screens/0fd5b8fa-d3e5-4075-9558-cb2c86668cfd) | Ticket types as a short list with one Edit per row instead of inline editing in a grid. |
| Eventbrite | [Attendee ticket QR](https://mobbin.com/screens/7dedb891-b93a-48ad-9e3f-3463ae4064c6) (from the POS recon) | What the guest shows at the door: one QR per ticket. The box office shows the issued payloads the same way, one per ticket, only after the checkout answer. |
| Partiful | [QR code sheet "Scan code to RSVP"](https://mobbin.com/screens/b4c4740c-1b0e-4f57-a8d2-14c048a0b3b2) | A ticket's code shown large on its own, with copy and save next to it. |

Not found in Mobbin's index: Eventbrite Organizer's check-in and box office screens (a search for them returned only the consumer app), Dice's door app, Tock's event admin, and Square's or Shopify's event-ticketing screens. Toast POS is not indexed (see the POS recon).

## What the references agree on, and where we differ

- **Scanning is a loop, not a form.** Every check-in tool returns to a ready-to-scan state immediately and shows the last result until the next scan. We keep the field focused after each scan and clear it, and keep a list of recent scans for the "did that one go through?" question.
- **Refused scans need a reason a guest can hear.** Luma and Eventbrite show "already checked in" with a time. The contract gives five reasons (`invalid`, `wrong_session`, `already_admitted`, `revoked`, `session_ended`) and `admitted_at`; each has its own line of copy.
- **Seat maps are for choosing, not decoration.** We draw only what the contract returns (row, number, state) and say each seat's state in words for screen readers.
- **Event tools lead with charts.** Sweatpals and Square open on donuts and bar charts. ATELIER's admin shows the numbers in tables: the manager reads exact counts and totals and compares them with Square.

## Decisions

- **Box office pays through the hold checkout route.** The contract also accepts a POS `cart_id`, but the shared register store (`packages/commerce/square-pos/register-store.ts`) cannot take over a cart created elsewhere, so the hand-off is described in handoff.md and not built.
- **A ticket is shown as issued only from `TicketingCheckoutResponse.tickets`.** A declined, unverified or lapsed payment shows its reason and no tickets.
- **A route that answers 404 without Medusa's error body reads "not available on this server yet"**, distinct from an empty list, so a manager on an older build knows it is the server and not their data.
