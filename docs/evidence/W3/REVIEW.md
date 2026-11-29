# W3 review (contract PR)

One review pass by an `ecc:typescript-reviewer` subagent over the uncommitted diff, before the first commit. It found no critical or high issues. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| The default Compose sheet drag handle is onSurfaceVariant at 40%, under 3:1 in both schemes; the row measured it at full opacity | medium | The row now measures `outline` on `surfaceContainerLow`, the colour of a `ModalBottomSheet.DragHandle` slot, and the default handle's failure is stated in the row. W3a item 8 in `INVENTORY.md` adds the slot |
| "field idle indicator" was measured on the page; the filled field draws it on its own container | medium | Background is now `surfaceContainerHighest` |
| FAB, chip and card rows named Compose controls that do not paint those role pairs | low | Relabelled as role pairs where no default control paints them; added FAB (`onPrimaryContainer`), selected FilterChip, SuggestionChip and filled Card rows |
| Segmented-button reason credited the outline, which every segment has | low | Reason names the check icon only |
| `AA` thresholds duplicated `THRESHOLD` from `contrast.ts` | low | Imports `THRESHOLD` |
| A translucent bottom layer would be measured as opaque | low | `flattenLayers` throws on it |
| "idle rail label" was attributed to `tertiaryLabel`; the Swift rail draws idle labels with the system `.secondary` | low | Attribution removed; `INVENTORY.md` row 12 records the system styles |
| `Button.tsx:89` cited for `ActivityIndicator`; the usage is line 128 | low | Fixed |
| The nav palette test checked 3 of 10 fields; the scheme test checked one role per toolkit | low | Both now check every field and every role |
| `Scheme` is a generic name on the theme root entry | low | Not changed: nothing else in `@acme/theme` exports `Scheme` |

Devin Review on #53 (`native-contrast.ts:110`): the OutlinedButton row measured `outline`, but Compose's default `ButtonDefaults.outlinedButtonBorder` reads `outlineVariant`, 1.32:1 light and 1.41:1 dark. The row now measures `outlineVariant` and is decorative, because SC 1.4.11 does not require a boundary on a button whose label identifies it; the label is measured. If a kit button relies on the edge alone, W3a draws it in `outline`.

Not reviewed: on-screen rendering (no device run; see `DEVICES.md`).

## W3c (web native controls)

One review pass by an `ecc:react-reviewer` subagent over the staged diff, before the first commit. It found no critical issues. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| The drawer called `close()` when `open` went false and stayed drawn as a fixed layer for the exit: outside the top layer, the page was live, scroll unlocked and the box swallowed clicks | high | The drawer stays modal until the exit timeline ends; `close()`, the scroll unlock and the focus return run when it unmounts |
| The drawer's document-level Escape handler also closed the drawer when Escape was meant for a Dialog opened on top of it | high | The Escape branch is gone; `cancel`, which the browser fires on the topmost modal only, calls `onClose` |
| With `showModal()` the right rail is inert while the drawer is open; before, it stayed clickable | medium | Kept, and stated in the component comment: the drawer is modal (W2 `mode="modal"`), so the rest of the page, the rail included, is inert. A click on the rail lands on the dialog box and closes the drawer, so reaching a rail item takes one more click than before. This changes the W2 behaviour; the rail is still not covered |
| A queued `close` event could shut a drawer reopened before it ran | medium | The handler checks `!e.currentTarget.open` too |
| `flex` on the `<dialog>` overrode the UA `display:none` while closed (server HTML, hydration) | medium | `open:flex` only |
| `justify-center` with `overflow-y-auto` cut off the top of a card taller than the viewport | medium | The frame centres with `my-auto` (`mt-auto` for `position="bottom"`) |
| A text-selection drag from the card onto the scrim closed the dialog | medium | The scrim closes only when the press started on it; the dialog's own click handler is gone. The `ModalRoundTrip` story checks the drag |
| `SelectBase` dropped a caller's `onChange` | medium | It calls `onChange`, then `onValueChange` |
| `aria-label` on Select overrides the visible label (label in name) | low | Not changed: it is only set when a caller passes `aria-label`; the default name is the `<label for>` |
| A controlled Select whose `value` starts `undefined` warns | low | Passes `value ?? ''` |
| An owner that ignores `onClose` after the browser closed the element itself | low | The element is shown again if it is still mounted |
| `overflow: hidden` on `<html>` shifts the layout by the scrollbar width | low | The lock also sets `scrollbar-gutter: stable` |
| The drawer scrim called `onClose` again during the exit | low | Guarded by `open` |
| `open: _open` unused | low | Lint passes; kept so `open` is not forwarded to the card |

Browser checks: story `play` functions run by the storybook vitest project (`apps/storybook/vitest.config.ts`, Playwright, headless Chromium). They cover what is in each story's comment: `<dialog>` and `:modal`, no nested `role="dialog"`, focus in and back to the opener, the close control, the scrim, a drag that must not close (Dialog); `<select>` named by its label, picking an option, `aria-invalid` and `aria-describedby` (Select); ten `<progress>` elements with value or indeterminate, and a `<meter>` (Progress); `<dialog>`, Tab wrap, focus back, the scrim (drawer). Red-green: with the `main` versions of `Select.web.tsx` and `KineticDrawer.web.tsx` and without `Dialog.web.tsx` and `progress-root.web.tsx`, the first four checks failed (5 of 26 tests); with this branch they pass. The drag check was added after that run and was not red-checked.

Escape is not sent as a key in these tests: synthetic key events do not make Chromium fire `cancel`, so the tests dispatch `cancel` on the element. That the browser fires `cancel` on Escape is browser behaviour these tests do not exercise.

NOT VERIFIED: a screen reader (VoiceOver, NVDA) on any of these controls; Firefox and Safari; the customizable select picker on screen (headless Chromium supports `appearance: base-select`, but no test looks at the drawn picker); `prefers-reduced-motion` on the drawer exit.

Bot reviews on #54:

| Finding | Source | Resolution |
| --- | --- | --- |
| A controlled Select with no matching value (ConfirmDestructive's reason starts unset) showed the first option, and picking it fired no change, so the confirm button stayed disabled | Codex P2, Devin | When no option holds the value, the select renders an empty, disabled, hidden option for it, so the field shows nothing and the first real pick fires a change. The `States` story checks this on an "Unset" field |
| In the customizable picker, hover or focus on the selected row replaced its tone face with `ink-800` and kept the dark label (1.41:1) | Devin | The highlight rules skip `:checked`, so the selected row keeps its face; its focus outline takes the face's ink colour (the measured "night on orange face" and "white on royal face" pairs) |
