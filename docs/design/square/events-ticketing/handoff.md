# Events & Ticketing: handoff

Route: `apps/medusa/src/admin/routes/ticketing/page.tsx`, label "Events & Ticketing" in the Medusa admin sidebar, served at `/app/ticketing`.

Components: `apps/medusa/src/admin/components/ticketing/`. Calls: `packages/commerce/ticketing/client.ts` (`createTicketingClient`), with the dashboard's session cookie, same origin as `lib/sdk.ts`. Page state: one Zustand store per mounted page (`useInstanceStore(initialTicketingState)`), driven by `ticketingController` in `ticketing-store.ts`. Form drafts live in TanStack Form (`useAppForm` from `@acme/ui/admin/form`). No `useState`, no `useReducer`.

## Kit entries and imports

| Piece | Import | Used for |
|---|---|---|
| `View`, `Section`, `Header`, `Heading`, `Paragraph`, `Text`, `List`, `ListItem`, `Input`, `Label`, `Button` | `@acme/ui/html/host` | All structure. No lowercase JSX |
| `Button` (raw DOM, for tabs and seats) | `@acme/ui/html/elements` | Tab buttons with `role="tab"`, seat toggles with `aria-pressed` |
| `DataTable`, `ColumnDef` | `@acme/ui/admin/table` | Events, sessions, ticket types, venues, sales, attendees, promoters, report rows |
| `useAppForm` | `@acme/ui/admin/form` | Event, session, ticket type, venue, add-on and promoter forms |
| `AdminSchedule`, `CalendarEntry` | `@acme/ui/admin/schedule` | An event's sessions by day |
| `dayKey`, `pickerDate`, `allowedDay` | `@acme/ui/calendar-date` | The report's from and to dates, the schedule day |
| `useInstanceStore`, `useStore` | `@acme/ui/use-instance-store` | Page store |
| `ActionButton`, `Field`, `SelectField`, `Panel`, `StateBlock`, `Status`, `Tag`, `InlineMessage`, `SmallForm`, `MoneyRow`, `FOCUS` | `components/pos/pos-ui.tsx` | The Point of Sale page's compositions, reused so both pages look and behave the same |
| `tokenize`, `SquarePaymentMethod` | `components/pos/web-payments.tsx` | Turning the Square card form into a `source_id` |
| `createSquarePosClient` (via `createPosClient`), `loadPosLocations` | `components/pos/pos-api.ts` | Square location and Web Payments settings for the card form |
| `formatMoney`, `parseMinor` | `packages/commerce/square-pos/copy.ts` | Money in and out, integer minor units |

The shared web date picker (`packages/ui/CalendarDatePicker.tsx`) has no package export of its own (only `./calendar-date`, the types and helpers). The report's dates are a host `Input type="date"` wired with the same `allowedDay` check the picker uses. See critique.md.

## Page

```
┌ Events & Ticketing ──────────────────────────────────────────┐
│ Sell and scan tickets for showroom events. Medusa counts     │
│ every place; Square takes box-office cards.                  │
└──────────────────────────────────────────────────────────────┘
[Offline banner]  [No business banner]
[Events][Venues][Sales][Box office][Admissions][Attendees][Promoters][Reports]
┌ tab panel ───────────────────────────────────────────────────┐
```

Tabs: WAI-ARIA tablist from `sm` up (arrow keys, Home, End, one tab stop), a labelled select below `sm`. The chosen tab is `section` in the store. A tab loads its data the first time it opens; Reload buttons load again.

Page banners:

| Condition | Banner |
|---|---|
| `navigator.onLine === false` | orange, "You are offline": writes are disabled until the connection returns; reads keep their last answer |
| any answer with code `business_not_assigned` | red, "Your account is not assigned to a business", with what to ask the owner |

## Shared states for every load

`Remote<T>` per load: `idle`, `loading` (keeps the previous answer), `ready`, `failed` (keeps the previous answer).

| State | Shows |
|---|---|
| Loading, nothing yet | `DataTable` loading rows, or "Loading…" status line |
| Ready, empty | `EmptyBlock` with what the list holds, why it is empty and how to start ("No events yet. Create the first one for a venue.") |
| Failed, `route_missing` | "{Thing} is not available on this server yet" and "This Medusa build does not serve {route}. Update the server, then reload." No retry button: a retry would answer the same |
| Failed, `forbidden` / `business_not_assigned` | "You cannot see {thing}" with the server's message |
| Failed, `network` | "Medusa did not answer. Check the connection and try again." + Try again |
| Failed, anything else | the copy for the code (`errorMessage`), the server's message as the detail, Try again |
| Failed with a previous answer | the failure block above the previous rows |

## Events

Calls: `events({ status, limit: 20, offset })`, `event(id)`, `createEvent`, `updateEvent`, `createSession(eventId)`, `updateSession(id)`, `createTicketType(sessionId)`, `updateTicketType(id)`, `venues()` (for the venue select), and Medusa's `GET /admin/stores` for the store's default currency (prices are typed in it).

```
┌ Events ───────────────── Status [All ▾]  [Reload] [Create event] ┐
│ Title                  Kind              Venue     Status  Sessions [Open] │
└──────────────────────────────────────────────────────────────────┘
┌ Spring collection launch  [On sale]   [Edit event] [Back to events] ┐
│ Venue, kind, product id                                           │
├ Sessions ─────────────────────────────────────── [Add session] ───┤
│ AdminSchedule: day picker, one lane per venue, sessions as blocks │
│ Table: Starts  Ends  Capacity  Sales close  Status  [Edit]         │
├ Ticket types ──── Session [Fri 20 Dec 18:00 ▾]  [Add ticket type] ┤
│ Name  Kind  Section  Price  Admits  Allotment  Refunds  Upgrades to [Edit] │
├ Add-ons ──────────────────────────────────────────────────────────┤
│ Title  Kind  Price  [Remove]                                       │
│ Variant id [______] Kind [Parking ▾] [Add add-on]                  │
└───────────────────────────────────────────────────────────────────┘
```

- Forms open in place of the table they edit, inside the same panel, with Save and Cancel. Escape does not close them (no overlay); Cancel returns focus to the button that opened the form.
- Session times are typed in the browser's time zone (`datetime-local`) and sent as ISO. The schedule and tables show them in the venue's time zone, named next to the time.
- Ticket type price is typed in major units of the store's default currency and sent as `price_minor`. A comp may be 0. When the store currency did not load, the price field is disabled with "The store currency did not load".
- "Upgrades to" is one checkbox per other ticket type of the same session.
- Add-ons: the contract replaces the whole list on update, so Add and Remove send the full list built from the event the server last returned.
- Capacity and allotment errors (below sold and held) come back as `invalid_input` or `not_allowed` with the server's message, shown under the form.

| State | Shows |
|---|---|
| No venues | Create event disabled with "Add a venue first" and a button to Venues |
| Event with no sessions | "No sessions yet. Add one to start selling." |
| Session with no ticket types | "No ticket types for this session yet." |
| Ticket type price `null` | "No price in the default region", orange tag |
| Session `cancelled` | neutral "Cancelled" tag; it is not offered in Box office or Admissions |

## Venues

Calls: `venues()`, `createVenue`, `updateVenue`.

Table: Name, Address, Time zone, Sections (each "Gallery floor · general admission · 120" or "Runway · reserved · 30 seats"), Edit.

Create form: name, address, time zone (IANA, default the browser's), stock location id, then sections. Each section row: name, kind (general admission / reserved), then capacity (general admission) or rows ("A, B, C") and seats per row (reserved). Add section, Remove section. Sections cannot change after a venue sells, so Edit shows name, address, time zone and stock location only, with "Sections are fixed once tickets sell. Add a new venue to change them."

## Sales

Calls: `sales({ session_id, channel, staff_user_id, promoter_id, limit: 25, offset })`, plus `promoters()` and `events()` for the filter options.

Filters: Event session (select built from events; "All sessions"), Channel (All, Online, Box office), Staff user id (text), Promoter (select). Changing a filter loads page 1. Table: Sold at, Channel, Session, Tickets (count, people), Total, Promoter, Order. Pagination: "21–40 of 133", Previous, Next.

Empty: "No sales match these filters." Without filters: "No confirmed sales yet."

## Box office

Calls: `events({ status: 'on_sale' })`, `availability(sessionId)`, `seats(sessionId)`, `promoters()`, `createHold`, `hold(id)`, `releaseHold(id)`, `checkout(id, { source_id, idempotency_key, email })`. Card form: `loadPosLocations()` then the POS `capabilities(square_location_id).web_payments`.

Steps on one screen, top to bottom:

```
1 Event [▾]  Session [▾]                            [Refresh availability]
2 Ticket types:  VIP · $120.00 · 6 left   [-] 0 [+]
                 Runway (reserved) · $80.00 · 12 left   seats: A3, A4
  Seat map (reserved sections): rows of seat buttons + legend
  Add-ons:       Parking · $15.00          [-] 0 [+]
3 Buyer email [_____]   Promoter [None ▾]
  [Hold tickets]
──────── after the hold ─────────
  Held until 19:42 · 9:12 left   (countdown, status role)
  Lines and total from the hold
  Card (Square's form)  [Charge $175.00]   [Release hold]
──────── after the checkout answer ─────────
  Tickets issued (2) · Order order_… · Square payment …
  One block per ticket: admits N, credential id, the QR payload text, Copy
  [New sale]
```

- Availability: `remaining_tickets` and `remaining_people` per type; the stepper's max is `remaining_tickets`. A sold-out type shows "Sold out" and a disabled stepper. Refresh availability reloads both availability and the seat map.
- Seat map: one group per reserved section, one row per `row`, seats ordered by number. Each seat is a toggle button.

| Seat state | Look | Interaction |
|---|---|---|
| available | outline in `ui-border-strong`, number inside | toggles selection |
| selected | number on a square filled with `ui-button-inverted`, `aria-pressed="true"` | toggles back |
| held | diagonal hatch on `ui-bg-disabled`, number muted | disabled, "held" in its name |
| sold | filled `ui-fg-muted`, number in `ui-fg-on-inverted` | disabled, "sold" in its name |

  A selected seat counts toward the reserved ticket type chosen for its section (a select above the section when it has more than one type). The legend repeats the four states in words.
- `GET seats` answering `route_missing`: "The seat map is not available on this server yet. Reserved tickets cannot be chosen by seat here." General admission still sells.
- Hold errors: `sold_out`, `seat_taken` (reload seats and availability, keep the other choices), `sales_closed`, `promoter_unknown`, `invalid_input`.
- Hold expiry countdown: the store ticks `now` once a second while a hold is `held`. Text "9:12 left", announced politely only at 5:00, 1:00 and 0:00 (a separate `aria-live` line). At 0:00 the Charge button disables and the block reads "This hold ran out. Nothing was charged. Hold the tickets again." The server is the authority: a checkout after the deadline answers `hold_expired`.
- Charge: one idempotency key per hold and attempt. A retry after `network` or `square_unavailable` reuses it; a new card token after `payment_declined` gets a new key. Button reads "Charging…" while waiting; the card form and Release are disabled.
- Checkout answers:

| Answer | Shows |
|---|---|
| 200 | the tickets from `tickets[]` only. Nothing else marks a ticket as issued |
| `payment_declined` | "Square declined the card. The places stay held until the timer runs out." Card form stays for another card |
| `payment_unverified` | "Square has not completed the payment. No tickets were issued." Check hold, Try again |
| `hold_expired` | "The hold ran out before the card was charged. Nothing was charged." New sale |
| `hold_lapsed_refunded` | "The hold ran out during payment and the places sold. The payment was refunded." New sale |
| `square_not_connected` | "No Square payment service is connected for this business." |
| `square_unavailable` / `network` | "Square did not answer. Try again; the card will not be charged twice." |

- Card form unavailable (no mapped Square location, or `web_payments` is null): "Card payments are not set up for this business" with the reason; the hold can still be released.
- Upgrades started in Attendees land here with the upgrade hold loaded (step 3 onward).

### POS register hand-off

The contract lets a hold join a POS cart: `POST /admin/ticketing/holds { cart_id }` makes the tickets cart lines, the register's checkout pays them, and the cart's completion issues the tickets. "Sell at the register" in the box office creates a POS cart for the first mapped Square location, holds the chosen tickets with its `cart_id`, then opens `/app/point-of-sale?location=…&cart=…`. The register page calls `resumeCart(cartId)` on the shared register store, which reads the cart back from Medusa and refuses a cart from another location or one already paid. Cash, Terminal, split tender and add-ons from the catalog then work as for any sale. "Hold tickets" keeps the direct path: the hold checkout route with a Web Payments card token.

If no Square location is mapped yet, the button says so ("Map a Square location in Square sync before selling tickets at the register.") and nothing is held.

## Admissions

Calls: `events()` for the session picker, `admit({ payload, session_id })`.

```
Session [Spring launch · Fri 20 Dec 18:00 ▾]   (optional: "Any session")
Scan or type the ticket code [____________________]   (autofocus)
┌ result ──────────────────────────────────────────┐
│ ADMITTED  Admits 2                                │  green block, 24px type
│ or                                                │
│ REFUSED  Already admitted at 19:02               │  red block, reason line
└──────────────────────────────────────────────────┘
Recent scans: time · result · reason · code tail (last 20, newest first)
```

- Enter submits. The field clears after every answer and keeps focus; it is never disabled, so a wedge scanner's next code is not lost. A code arriving while one is in flight waits in a queue and is sent next.
- Refusal reasons and copy (copy.md): `invalid`, `wrong_session`, `already_admitted` (with `admitted_at` time), `revoked`, `session_ended`. The server's `message` is shown under the reason.
- A failed request (network, 403) is not a refusal: "This scan did not reach Medusa. Scan again." in orange, and the code stays in the field.
- Session picker with events `route_missing`: "Any session" only; the server still checks the session from the code.

## Attendees

Calls: `events()`, `attendees(sessionId, { q, status, limit: 25, offset })`, `refund({ credential_ids, reason })`, `upgrade({ credential_id, ticket_type_id, email })`.

Controls: Session select, Search (email, ticket id or order id; Enter or Search), Status (All, Not admitted, Admitted, Revoked). Table: select checkbox, Email, Ticket type, Seat, Admits, Status, Admitted at, Channel, Order, Actions (Upgrade, Refund).

- Refund: inline confirm under the table naming the count, "Refund 2 tickets?", reason (required, 192 characters), "This cannot be undone. The tickets stop admitting." Buttons "Refund 2 tickets" (danger) and "Keep tickets". Selected tickets must share one order; otherwise the button is disabled with "Pick tickets from one order." Admitted tickets cannot be refunded (server `ticket_used`).
- Upgrade: inline picker of the types in the ticket's `upgrade_to`, "Hold upgrade". The answer is an upgrade hold priced at the difference; the page moves to Box office to take the card.
- Pagination as Sales. Empty: "No attendees match." / "Nobody holds a ticket for this session yet."

## Promoters

Calls: `promoters()`, `createPromoter`, `updatePromoter`, `deletePromoter`.

Table: Name, Contact email, Tracking code, Commission, Added, Edit, Remove (inline confirm "Remove Studio North? Their past sales keep the credit."). Form: name, contact email, tracking code (a-z, 0-9 and hyphen, 3 to 40), commission % (stored as basis points, empty for none). Helper text: "Reported only. The starter never pays commission."

## Reports

Calls: `reports({ group_by, from, to })`.

Group by: Event, Venue, Staff, Location, Channel, Promoter. From and To dates (defaults: first of this month to today). Table: Group, Tickets sold, Refunded, Admitted, People, Gross, Refunded amount, Net, Commission (promoter only). A totals row at the bottom sums every column; money in the currency of the store, tabular figures, right-aligned. The route answers `invalid_input` for a group this server does not know (promoter on an older build): "This server cannot group by promoter yet."

## Focus and keyboard

- Tab order: header, banners, tabs, then the panel top to bottom.
- Opening a form moves focus to its first field. Cancel and Save return focus to the button that opened it.
- Admissions: the scan field has focus on entering the tab, after every answer, and after the session changes.
- Seat map: every seat is a button in the tab order within its section; Space or Enter toggles.
- Inline confirms move focus to their first control; "Keep" returns it.

## Responsive

From `sm` the tabs are a row, forms are two columns where fields pair (starts/ends, capacity/sales close). Below `sm`: tabs become a select, forms one column, `DataTable` uses `layout="records"`.
