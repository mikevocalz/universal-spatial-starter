# Point of Sale, admin sections: accessibility (WCAG 2.2 AA)

Shared foundations (labels, focus ring, target size, live regions) are in `docs/design/square/pos-register/accessibility.md`. Same status labels: Built means in code; nothing here was run in a browser or screen reader.

| Criterion | Plan | Built |
|---|---|---|
| 1.3.1 Tables | Captioned data tables | Built. Every `DataTable` has a caption (visually hidden): "Sales at this location, newest first", "Register sessions at this location, newest first", and so on |
| 2.4.6 Headings and labels | One heading per card | Built. "Sales", "Sale, {time}", "Register {id}", "Session history", "Square drawer shifts", "Square Terminals", "Staff" |
| 3.3.1 Errors | Refund reason required | Built. The reason error appears only after a submit attempt, linked to the field; amount parse errors show as soon as the text is not an amount |
| 3.3.4 Error prevention (financial) | Refunds and role removal are deliberate | Built. Refund button names the amount ("Refund $40.00"); the server rejects anything over what is left. Removing POS access asks inline with the person's name and "Remove access" / "Keep access" |
| 4.1.2 Row actions | Buttons named by their row | Built. "View sale from 3 Dec 2026, 10:02", "Show cash movements for the session opened …", "Save role for ana@…", "Remove POS access for ana@…" |
| 4.1.3 Status | Results announced | Built. "Refunded $40.00.", "Recorded.", "Saved ana@…'s role." are `role="status"`; failures `role="alert"`; the variance after close is `role="status"` |
| 1.4.1 Colour | Variance and status not by colour alone | Built. The variance chip shows the signed amount; status chips show the word |

Not verified: screen reader passes, zoom and reflow, and the DataTable's record layout under 600px with the staff role select.
