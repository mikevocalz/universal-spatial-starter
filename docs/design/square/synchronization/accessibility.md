# Square sync screen: accessibility review

Standard: WCAG 2.2 AA. Two passes: the plan (handoff.md) before code, then the built screen (`routes/square-sync/page.tsx` and `components/square/*`) by reading the rendered element tree in code. Not yet run: a screen reader session, a browser zoom test and an axe scan on a running admin. Those need the Medusa dev server, which this change did not start.

## Pass 1: the plan

| # | Finding | Criterion | Severity | Change made to the plan |
|---|---|---|---|---|
| 1 | Ten sections in a segmented control is a radio group with ten options and no panel relationship | 1.3.1, 4.1.2 | Major | Tab list with `role="tab"`/`tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, roving tabindex |
| 2 | Ten tabs do not fit a phone width; wrapping tabs reflow into an unclear grid | 1.4.10 Reflow | Major | Below `sm`, a labelled `Select` replaces the tab list |
| 3 | Status chips coloured green/orange/red would carry meaning by colour | 1.4.1 | Major | Every chip holds a word ("Failed", "Partly paid"); colour repeats it |
| 4 | Result messages from Replay/Retry would be invisible to screen readers if shown only as a banner | 4.1.3 Status messages | Major | Always-mounted `role="status"` (success) and `role="alert"` (error) regions |
| 5 | Several "Replay" buttons in one table have the same name | 2.4.6, 2.5.3 | Major | Accessible name includes the row: "Replay payment.updated, 3 Dec 2026, 14:02"; it starts with the visible label |
| 6 | Small buttons in table rows | 2.5.8 Target size (minimum) | Minor | `min-h-11` (44 px) on every button and tab |
| 7 | Disabled buttons while pending give no reason | 4.1.2 | Minor | `aria-busy` and busy text ("Replaying…") |
| 8 | Count badges on tabs read as bare numbers | 1.3.1 | Minor | Number is `aria-hidden`; a visually hidden ", 3 to review" follows the tab name |

## Pass 2: the built screen

| # | Check | Result |
|---|---|---|
| 1 | No raw intrinsic JSX; landmarks and headings come from kit elements | Pass: `Section` + `aria-labelledby` per card, `h2` page title, `h3` per card |
| 2 | Tables have captions and header cells | Pass: `DataTable` `caption` on every table (visually hidden), `th` headers, sortable headers are buttons with `aria-sort` (kit) |
| 3 | Tab keyboard model | Pass in code: Arrow keys, Home, End move and select; focus moves with `document.getElementById(tabId).focus()`; only the selected tab has `tabIndex=0` |
| 4 | Tab panel naming | Pass: `role="tabpanel"`, `id`, `aria-labelledby` the selected tab. Below `sm` the tab is `display:none`; `aria-labelledby` still resolves hidden elements |
| 5 | Focus visible | Pass: `focus-visible:shadow-borders-focus` on every button, tab and select; the kit's `.acme-dt-root` focus rule covers table controls |
| 6 | Status messages | Pass: result text goes to the live regions; load errors render `role="alert"`; loading text is `role="status"` |
| 7 | Error identification | Pass: each failure says what happened, why and what to do (copy.md) |
| 8 | Permission denied and signed out | Pass: no retry button offered when retrying cannot help |
| 9 | Settings form labels | Pass: kit `FormField` wires `label`/`htmlFor`, `aria-invalid`, `aria-describedby` |
| 10 | Contrast | Not measured. Text uses Medusa's `ui-fg-*` and `ui-tag-*-text` on `ui-tag-*-bg`, the pairs Medusa's own StatusBadge uses. Measure in both admin themes before release. |
| 11 | Reflow at 320 px / 400 % zoom | Not measured. Expected to pass: tables switch to record rows under 600 px, grids collapse to one column, no fixed widths |
| 12 | Long ids | Pass in code: ids use `break-all`, so a 26-character Square id wraps instead of forcing horizontal scroll |

Open items before release: contrast measurement in light and dark, VoiceOver pass over the tab list and a Replay round trip, 400 % zoom check.
