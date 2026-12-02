## Mobbin pass: consultation booking and call

Routes: web `/consultations`, `/consultations/[id]/call`; mobile `consultations`, `consultations/[id]/call`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Filter: booking reads as who, then day, then time, then confirm; the call shows the designer and two or three controls, with leaving always in reach.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Booking: adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Calendly | Web | https://mobbin.com/screens/57876292-340c-408a-9563-fe0ab9f5dcbd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Three columns: who and duration, a month grid with available days marked, then the chosen day's time list; time zone under the grid | TAKE: what and how long on the left, the month in the middle, times for the chosen day on the right; time zone stated under the grid. | `CalendarMonthGrid`, `List` of `Button` (outline) slots, `Select` (time zone), `AdaptivePanes` |
| Upwork | Web | https://mobbin.com/screens/cc036815-94c4-4081-820e-74c69a4a6e18?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Dialog: duration, month grid, time zone select, time list, one Confirm at the bottom right | TAKE: the same three decisions inside a dialog when booking starts from a product or designer page. | `ResponsiveDialog`, `CalendarMonthGrid`, `Select`, `Button` |
| Airbnb | Web | https://mobbin.com/screens/77a39636-9617-4723-bcaf-f220c3e1c650?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Guests stepper, a one-week day strip, then services each with its own grid of time slots; price and Next pinned in the footer | TAKE: a week strip in place of a month when only the next days matter; total and Next pinned in the dialog footer. | `SegmentedControl` (week strip), `Button` slots, `Toolbar` footer |
| Fresha | iOS | https://mobbin.com/screens/d411fbb9-4912-4e43-8bc4-b5dd4422f6a8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Professional picker, a calendar button, a horizontal day strip with unavailable days dimmed, then full-width time rows | TAKE: designer first, then day strip, then times; unavailable days dimmed, not hidden; the full calendar behind one button. | `Select` (designer), `IconButton` opening `CalendarDatePicker`, `List` |
| Headspace | iOS | https://mobbin.com/screens/cd257e32-0152-4f03-ae01-3abe559aec27?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Filter bar, month calendar, slots grouped under Morning | TAKE: slots grouped by part of day. | `CalendarMonthGrid`, `Heading` per group |
| Rover | iOS | https://mobbin.com/screens/9a7418a8-9614-4969-b135-bc4738a00bb9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One section per decision stacked, helper text, one bottom CTA | TAKE: one decision per section, a single sticky primary. | `Fieldset` and `Legend` from `@acme/ui/html`, `Button` |

### Call: adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Upwork | Web | https://mobbin.com/screens/3c96b415-4af9-487d-80f2-66eb5609d5f7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Pre-call check: camera preview, microphone and camera selects under it, a settings button, one Start button on the right | TAKE: a device check before joining: preview, mic and camera selects, one join action. | `Select` x2, `IconButton`, `Button` |
| Delphi | Web | https://mobbin.com/screens/f495e1b5-5a89-4592-a7e4-42ee9d511c87?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One participant centred with name and a speaking state, elapsed time at the top, two controls at the bottom (mute, end) | TAKE: one person, a timer, two controls. A consultation is one designer and one client. | `Avatar`, `Timestamp` (elapsed), `IconButton` x2 |
| Quo | Web | https://mobbin.com/screens/a3e7160d-c581-43b1-9fcb-bd1afff6915e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Call panel docked over the conversation with participants and a control row; the thread stays visible behind it | TAKE: the call sits beside the consultation's thread so shared links and pieces stay reachable. | `AdaptivePanes` (call pane plus inbox thread) |
| Slack | iOS | https://mobbin.com/screens/57d44a5c-94da-4919-b6e7-cdc31267419c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Header with minimise, title, participant count and Leave; two labelled tiles; one bottom row of mic, camera, chat and more | TAKE: Leave always visible top right; one control row; name labels on tiles. | `Toolbar`, `IconButton`s, `Button` (Leave) |
| Discord | iOS | https://mobbin.com/screens/f8a5f19b-281a-4578-9f66-13965c37a029?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Back, name, speaker and chat in the header; control tray ending in hang-up | TAKE: hang-up is the last control; chat reachable from the header. | `Toolbar`, `IconButton` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Superhuman Mail | Web | https://mobbin.com/screens/1003d4d8-e434-43cf-9079-d299765cdb05?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Host-side booking page setup: week grid and a long settings column of calendars and conflict checks | REJECT for the client side: this is the host's setup. Its week grid belongs to the dashboard's `ConsultationCalendar`, not the storefront. |
| HoneyBook | Web | https://mobbin.com/screens/9393012b-5b41-4873-b236-2b00e4e01ffd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Scheduler page inside an editor with "Page 1 of 3", a Next button above the content and a required-field banner | REJECT: a multi-page wizard with the primary action above the choices. |
| Shopify | Web | https://mobbin.com/screens/73b7c008-7be1-42c3-8da6-f80839754adc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Voice call that is an empty canvas with a small mark and two controls | REJECT: the call never says who you are talking to. |
| Swiggy | iOS | https://mobbin.com/screens/3fef9c41-a18c-4665-8bbc-ea387e375aad?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A "10% off" badge on every date and slot, a cashback banner above the form | REJECT: discount badges on slots. |
| Klook | iOS | https://mobbin.com/screens/1de10963-1874-43f6-88de-8aff144639e1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Free-gift block, quantity cap warning and a points chip beside the price | REJECT: upsell and loyalty rows inside booking. |

Also returned and not logged: Zillow (tour availability set by an agent, host side), VEED (not a call).

### Patterns refused
- Discount or gift offers inside booking (Swiggy, Klook).
- Wizard pages that hide the other decisions, with the action above the choices (HoneyBook).
- A call screen that does not name the other person (Shopify).

### Queries used
- `book a consultation appointment page with date and time slot picker` (web, limit 6).
- `video call screen in browser with one other participant and call controls` (web, limit 5).
- `book an appointment with a consultant, pick date and time slot` (ios, limit 6).
- `one-on-one video call screen with a consultant` (ios, limit 6).
