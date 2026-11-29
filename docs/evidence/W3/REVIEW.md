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

## W3b (Apple controls)

Two review passes over the uncommitted diff before the first commit, read-only: `ecc:typescript-reviewer` over the TypeScript and `ecc:swift-reviewer` over the Swift. Neither found a critical issue. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| `Slider.ios.tsx` sized the Host to the slider on both axes; a SwiftUI `Slider` has no intrinsic width | high | `matchContents={{ vertical: true, horizontal: false }}`, as the other stretchy controls use |
| `Dialog.ios.tsx` could call `onClose` twice: once from a kit Button's own `onPress`, again from the native dismissal | medium | A per-instance store records whether this presentation's close was reported, set from `open` in a layout effect; the native dismissal reports only if it was not |
| An `actions` element that is not a kit Button was dropped silently, leaving SwiftUI's default OK | medium | `dialogActions` returns `complete: false` and `appleDialogSurface` sends that dialog to the sheet, where the element renders as given (`dialog-actions.test.ts`) |
| `onPress` was cast to `() => void` | medium | Typed in `ButtonLikeProps`; cast removed |
| The alert's trigger was 0 by 0 pt and might not be laid out | medium | 1 by 1 pt, still drawing nothing and hidden from VoiceOver. Presentation itself is NOT VERIFIED until a device run (`DEVICES.md`) |
| `Checkbox.ios.tsx` set the error as an accessibility hint and showed it as alert text, so VoiceOver read it twice | low | Hint removed |
| `DrawerRow.swift`: `AnyShapeStyle(.clear)` inference and line length | low | `rowFill` computed property with `Color.clear` |
| A malformed tint string would make the Expo prop conversion throw | low | Not changed: the only source is `nativeNavTint`, which returns a token hex (`native-nav.test.ts`) |
| YearGrid: with a year chosen, picking another decade keeps the old decade's years | low | Not changed: same rule as `YearGrid.tsx:67`, kept for parity; a fix belongs in the base and the model together |
| A plain alert's lone `ghost` button is not given the cancel role | low | Not changed: the cancel role is only inferred next to a destructive action, the one place the kit pairs them |

PR review on #55:

| Finding | Source | Resolution |
| --- | --- | --- |
| The SwiftUI sheet presents in its own view controller, so the kit sheet's Pressables (close, the Dialog's kit Buttons, ConfirmDestructive's form) get no touches without `RNHostView` | Devin Review, `Dialog.ios.tsx:49-55` | `BottomSheet.ios.tsx` wraps `SheetSurface` in `RNHostView`, which attaches its own touch handler inside a presented sheet (`@expo/ui` `ios/RNHostView.swift`, `build/PresentedContentContext.js`). The same gap existed on the compact ResponsiveDialog path and `NativeScreen.tsx` before this PR; the fork closes it there too. Taps in the sheet are NOT VERIFIED until a device run |
| With the decade still selected, picking it again fires no change, so its years cannot be reopened | Codex, `YearGrid.ios.tsx:46` | The decade step never holds a selection (`yearPickerChoices`); test added |

Product decisions (`product-decisions` skill), recorded in `INVENTORY.md`:

- **YearGrid: BUILD on a menu `Picker`.** `DatePicker` was rejected: it always holds a full date and always has one selected, and YearGrid's contract is a year with no implicit selection. Dropping the component was rejected: it is exported from `@acme/ui`, and the other lanes own its Android and web forms.
- **ConfirmDestructive: stays type-to-confirm, in the sheet.** A `ConfirmationDialog` cannot hold the typed field or the reason Select, and removing them would drop the safeguard G8 asks for.
- **Select and text field Hosts: DEFER.** They sit in the fixed night well, and the light-scheme tint on it is 2.73:1 by the WCAG formula. Blocker: a measured "tint on night well" row in `native-contrast.ts`.

Not reviewed: on-screen rendering and VoiceOver (no device run; see `DEVICES.md`).
