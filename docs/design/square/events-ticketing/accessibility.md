# Events & Ticketing: accessibility

Target: WCAG 2.2 AA. Source review only; no browser or screen reader was run in this lane.

| Criterion | How the page meets it |
|---|---|
| 1.3.1 Info and relationships | Every panel is a `Section` named by its heading. Tables are `DataTable` with a caption. Fields use `Label htmlFor`; hints and errors are tied with `aria-describedby`. The seat map is one `group` per section named "Runway seats", rows are groups named "Row A" |
| 1.4.1 Use of colour | Every status is a word (Admitted, Refused, Held, Sold, Sold out). Seat states are in each seat's accessible name and in the legend; held seats also carry a hatch pattern, sold seats a filled square |
| 1.4.3 / 1.4.11 Contrast | Only the dashboard's `ui-*` tokens, which Medusa measures for both themes. The admission verdict uses `ui-tag-green-*` / `ui-tag-red-*` text on their own backgrounds |
| 2.1.1 Keyboard | Tabs: arrows, Home, End. Seats: Tab between, Space or Enter toggles. Steppers are buttons. Scanner: Enter submits |
| 2.4.3 Focus order | Header, banners, tabs, panel. Forms take focus on open and return it to the opener on close |
| 2.4.7 / 2.4.11 Focus visible | `FOCUS` from pos-ui (`focus-visible:shadow-borders-focus`) on every control we draw |
| 2.5.8 Target size | Buttons and fields are `min-h-11` (44px). Seats are 36px squares with a 4px gap |
| 2.2.1 Timing adjustable | The 10-minute hold is set by the server and cannot be extended from the client. The time left is shown and announced at 5 minutes, 1 minute and expiry, and expiry charges nothing; staff can hold again. Recorded as a known exception |
| 3.3.1 / 3.3.3 Errors | Required fields say what is missing; server refusals show the copy for their code and the server's message |
| 4.1.3 Status messages | Loads use `role="status"`. Admitted scans `role="status"`, refused scans `role="alert"`, so a screen-reader user at the door hears refusals at once. The hold countdown announces only its three milestones |

## Scanner notes

A keyboard-wedge scanner types into whatever has focus. The scan field gets focus when Admissions opens and after every answer, stays enabled, and queues a code typed while another is in flight. Changing the session hands focus back to the field.

## Not verified

VoiceOver/NVDA reading of the seat map, forced-colours rendering of the hatch, zoom to 200% with the eight tabs, and contrast of `ui-tag-*` pairs in dark mode were not checked in a browser.
