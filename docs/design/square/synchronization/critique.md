# Square sync screen: critique of the built screen

Reviewed from the code and its states, after implementation. No screenshot: the Medusa dev server was not started for this change. Stage: first build, ready for a usability pass with one ops user on the Sandbox merchant.

## First impression

The eye lands on the title and the one primary button, Process events now, then the health sentence under it ("2 events failed and 1 conflict needs a decision."). That order fits the job: is something wrong, and can I push it along. The tab counts on Failed jobs and Conflicts point to where the problem is.

## Usability

| Finding | Severity | Fix |
|---|---|---|
| The list routes for failed events and conflicts are in the contract but not yet served, so both sections showed only "isn't available on this server" while the overview already holds failed recent events and open conflicts | Major | Applied: when the list route answers 404, Failed jobs shows failed events among the 50 most recent and Conflicts shows up to 50 open conflicts from the overview, each with a note saying so. Replay and Mark resolved work on those rows. |
| Overview repeated the Inventory table as a "Locations" card | Minor | Applied: removed from Overview. Inventory owns it. |
| Process events now is disabled for a disconnected merchant without saying why | Minor | Open: the Connection chip says "Disconnected"; a hint next to the button would be clearer. |
| Customers shows ids only | Minor | By design: Medusa stores an email hash. The section says so above the table. |
| No "last synced" time | Minor | Open: no route reports it. "Latest Square event" stands in and is labelled as what it is. |

## Visual hierarchy

- One primary button; everything else is secondary. Colour appears only on status chips, the offline banner and result messages.
- Cards follow Medusa's Container look and spacing, so the screen reads as part of the dashboard.
- Ids are monospace and wrap; money is right-formatted by `Intl` per currency.

## Consistency

| Element | Check |
|---|---|
| Action names | Replay → "Event queued again"; Retry → "Update queued to send again"; Mark resolved → "Conflict marked resolved" |
| Vocabulary | "event from Square" / "update to Square" everywhere; never inbox/outbox |
| Status chips | Always a word; same tone mapping across sections |
| Tables | All `DataTable` with a caption and the same empty-state block |

## Accessibility

See accessibility.md. From this pass: row action names include the row; result messages reach screen readers through always-mounted live regions; tabs follow the WAI-ARIA tab pattern; targets are 44 px. Contrast and zoom are still to be measured on a running admin.

## What works

- The health sentence turns eight counters into one line an operator can act on.
- Failure copy is sorted by cause (offline, signed out, no permission, gone, already queued, Square down), each with the next step.
- Sections load only when opened, and an action reloads exactly what it could have changed.

## Next

1. Usability session: ask an ops user to find and replay a failed `inventory.count.updated` event.
2. Hint beside the disabled Process button for disconnected merchants.
3. Swap the overview fallbacks out once the list routes ship (no code change needed: the tables take over when the routes answer).
