# Events & Ticketing: design system use

Same kit entries, dashboard tokens and local compositions as `docs/design/square/pos-admin/design-system.md`. The Medusa admin bundle cannot load the `@acme/ui/admin` barrel (it imports react-native), so the page builds on `@acme/ui/html/host`, `@acme/ui/admin/table`, `@acme/ui/admin/form` and `@acme/ui/admin/schedule`, coloured with the dashboard's own `ui-*` Tailwind tokens. ATELIER restraint carries over: one primary (inverted) button per view, status as a word on a tinted chip, no charts, no new tokens.

## What this page adds

| Need | Piece | Notes |
|---|---|---|
| Eight sections | `TicketingTabs` (`ticketing-ui.tsx`) | Same tablist behaviour as the POS `SectionTabs`, typed to the ticketing sections and their own ids (`tix-tab-*`, `tix-panel-*`) |
| A load that failed or a route the server lacks | `FailureBlock` | `route_missing` reads "not available on this server yet" with the route for a developer; no retry |
| Paged lists | `Pager` | "21–40 of 133", Previous, Next; the range is `aria-live="polite"` |
| Event, session, ticket type status | `Tag` | Draft neutral, On sale green, Closed neutral; Scheduled blue, Cancelled neutral |
| Attendee status | `Tag` | Active blue, Admitted green, Revoked neutral |
| Admission result | `ScanResult` | A large block: green background and "Admitted" for a yes, red background and "Refused" with the reason for a no. Type size `txt-xlarge-plus` for the verdict so it reads from a step away; the verdict word always shown, colour repeats it |
| Seat map | `SeatMap` | Seats are 36px squares (44px hit area with the gap), `rounded-md`, number inside in tabular figures. States in handoff.md. Hatching for held uses a repeating linear gradient of two dashboard tokens, so it shows in forced-colours mode as a disabled button |
| Hold countdown | `HoldTimer` | `tabular-nums`, orange tag under 2 minutes, red at 0 |
| Issued tickets | `IssuedTicket` | Admits count, credential id and the QR payload as selectable text in a sunken well, with a Copy button. No QR image: the kit has no QR renderer and no dependency is added; the payload is what the ticket email encodes |
| Report totals | the last `DataTable` row | Rendered as a separate summary list under the table (`MoneyRow`), because `DataTable` has no footer row |
| Dates | `DateField` | Host `Input type="date"` with `allowedDay` from `@acme/ui/calendar-date`, styled as `Field` |

## Do and don't

| Do | Don't |
|---|---|
| Show the server's numbers: availability, totals, refund amounts | Add up prices on the client |
| Show a ticket only from the checkout answer | Mark a hold "paid" or show a code before that answer |
| Say "not available on this server yet" for a missing route | Show an empty table for a route that does not exist |
| Keep the scan field enabled and focused | Disable the field while a scan is in flight |
