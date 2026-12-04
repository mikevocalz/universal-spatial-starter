# Events & Ticketing: critique

A review of the built page against handoff.md, the POS sibling pages and ATELIER's restraint rules, done from source after the build. No browser was run, so nothing here is a visual observation; `impeccable detect` over the changed files returned no findings.

## What works

- **Door staff get one loop.** The scan field takes focus on entry and after every answer, stays enabled, and queues codes that arrive mid-request. The verdict is a single large word with the reason under it, and refusals use `role="alert"`.
- **No ticket without the server.** The issued panel renders only `TicketingCheckoutResponse.tickets`. A declined, unverified or lapsed payment shows its reason and leaves the hold panel in place.
- **A missing route is not an empty list.** `route_missing` (a 404 with no Medusa error body) reads "{thing} is not available on this server yet" with the route for a developer and no retry button. The client tests pin the distinction.
- **The page matches its siblings.** It reuses the POS page's `Panel`, `ActionButton`, `Field`, `SelectField`, `Tag` and `StateBlock`, and the same tab behaviour, so Point of Sale and Events & Ticketing read as one admin.

## Fixed during the review

| Finding | Fix |
|---|---|
| The hold panel named seats through a stub that always returned nothing | `HoldLines` now reads the loaded seat map from the store and prints "Row A, seat 3" |
| A finished hold showed its raw status word (`released`) | `HOLD_STATUS` copy for each status |
| A wedge scanner can press Enter before React re-renders with the last characters | The Enter handler reads `scanText` from the store, not from the render; the Sales staff filter does the same |
| Clicking the recent-scans list was meant to refocus the field, through a click handler on a list | Removed (a click handler on a non-interactive element); focus returns after every answer and after a session change, and the docs say so |
| The event form's Cancel had a dead `disabled` expression | Removed |
| Ticket type prices assumed two decimal places when editing | `majorText` uses the currency's minor-unit digits (`packages/commerce/src/money.ts`) |
| The handoff drew a Sandbox tag the page has no data for | Removed from the handoff; the ticketing contract carries no environment |

## Open findings

| Finding | Severity | Why it stays |
|---|---|---|
| `AdminSchedule` brings its own copy ("Loading appointments…", "No appointments for this date.", "Read-only preview. Drag-to-reschedule…") and its own panel styling inside our panel | Moderate | The shared component takes no copy props, and this lane may not edit packages/ui. The fix is copy props on `AdminSchedule` |
| The shared web `CalendarDatePicker` has no package export, so Reports uses a host date input with the same `allowedDay` rule | Minor | Needs an `./admin/calendar-date-picker` export in packages/ui |
| No QR image for issued tickets, only the payload text with Copy | Moderate | The kit has no QR renderer and no dependency may be added. The delivery email carries the code; the box office can read the ticket id aloud |
| Card payments use the first Square location the business mapped | Minor | The backend charges its Sandbox location (`SQUARE_SANDBOX_LOCATION_ID`) whatever the form used; a location picker becomes useful once Medusa reads each business's Square binding |
| Session times are typed in the browser's time zone, shown in the venue's | Moderate | The contract takes ISO instants. Typing in the venue's zone needs a zone-aware input; the form says which zone it uses |
| Comps (zero total) still need a Square card source to check out | Moderate | Contract behaviour; the page says so and points to the POS register |
| `Selection` subscribes to the whole page state | Minor | It is mounted only while no hold exists, so the one-second countdown never re-renders it |

## Priorities

1. Copy props on `AdminSchedule`, so the sessions view stops saying "appointments".
2. A QR renderer in packages/ui (or a vetted dependency), so the box office can show a scannable ticket on screen.
3. The POS cart hand-off is built ("Sell at the register", handoff.md); it needs a browser pass with a mapped location and a Sandbox Terminal or cash register to confirm the full sale.
