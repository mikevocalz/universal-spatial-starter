# Integrations → Square: accessibility review

Standard: WCAG 2.2 AA. Reviewed against the code in `apps/web/app/(shell)/account/square/SquareSettings.tsx` and `packages/payload/src/admin/square/SquareIntegrationPanel.tsx`. Source review only; no screen reader session was run (see "Not verified").

## Findings and what was done

| # | Criterion | Finding | Fix |
| --- | --- | --- | --- |
| 1 | 4.1.3 Status messages | The old page printed "Checking connection…" and outcome text in plain `Text` with a live region on some lines only. | Web: outcome uses `Banner` (role status). Payload: connection status is a `Paragraph role="status"`; request errors use `role="alert"`. |
| 2 | 1.4.1 Use of colour | Status could be read from the badge colour. | The badge carries the word (Connected, Expired, …); colour only repeats it. |
| 3 | 1.3.1 Info and relationships | Facts were loose lines of text. | Web uses `KeyValueList` (term/detail pairs). Payload uses a list with "Label: value" items under a heading. Every section has a heading, and Payload sections are `aria-labelledby` their heading. |
| 4 | 3.3.2 Labels | Scope checkboxes used the raw scope name only. | Label adds "(granted)" for granted scopes, so the locked state is explained in the name, not only by `disabled`. |
| 5 | 2.4.3 Focus order | Disconnect confirmation in Payload is inline, not modal. | The confirmation section appears directly after the Permissions section, its text field has `autoFocus`, and "Keep connected" returns to the previous state. The web page keeps `ConfirmDestructive`, which traps and restores focus. |
| 6 | 3.3.1 Error identification | A failed disconnect closed the dialog in the old code path only on the web. | The shared `disconnect()` rethrows; both screens keep the confirmation open and show the error (web: dialog; Payload: the text field's error). |
| 7 | 2.5.8 Target size | Buttons come from the kit (`Button`, host `Button`); their rendered size is checked in the browser pass. | Measure in Chrome; see "Not verified". |
| 8 | 1.4.10 Reflow | Long merchant and location ids could overflow on phones. | Ids sit in wrapping text; `KeyValueList` drops to one column under 600 px. |

## Keyboard

| Element | Tab | Enter/Space | Escape |
| --- | --- | --- | --- |
| Business buttons | in order | select business | none |
| Check connection / Renew now | in order | run action | none |
| Scope checkboxes | in order | toggle (locked ones skipped by `disabled`) | none |
| Connect / Reconnect | in order | go to Square consent | none |
| Disconnect (web dialog) | focus moves into dialog | confirm when the typed word matches | closes and restores focus |
| Disconnect (Payload inline) | focus lands in the text field | confirm when the typed word matches | None; use Keep connected |

## Not verified

- No VoiceOver, NVDA or TalkBack pass. No contrast measurement in the running admin: the Payload view inherits Payload's theme variables through `.acme-admin`, and both light and dark need a check in a browser.
- The web page was not opened in a browser during this pass; the final Chrome run is at the end of the PR.
