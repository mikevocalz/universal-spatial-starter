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

## W3a (Android Compose controls)

One review pass by an `ecc:react-reviewer` subagent over the uncommitted Android forks, checked against the installed `@expo/ui` 58.0.30 `.d.ts`, `src/` and Kotlin. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| `Dialog.android.tsx` hosted `children` and `actions` in `RNHostView matchContents` on both axes, so React Native content had no width: long text would not wrap and `flex-wrap` rows had nothing to fill | high | Both slots, and the custom `header`, use `matchContents={{ vertical: true }}`, which takes the width from the dialog (RNHostView/index.d.ts) |
| The Dialog fork dropped `header`, `label` and `scrollableBody`; a long body would clip | high | `header` replaces the title slot, `label` sits above the title, and the text slot always scrolls (`verticalScroll`). `ariaLabel`, `footerAlign`, `backdropOverlay`, `backdropBlur` and `position` are listed in the docblock as not applying to the Material dialog |
| `Slider.android.tsx` never gave the Compose slider its name, and its Host sized on both axes with no `fillMaxWidth` | high | `semantics({ contentDescription: label })` and `fillMaxWidth()` on the slider, Host `matchContents` vertical only |
| `List.android.tsx` put kit `leading` and `trailing` views straight into Compose slots | high | Both go through `NativeSlot` (`RNHostView`) when they are elements, as `children` already did. `List.native.tsx` has the same gap on Android today; this fork closes it for Android |
| The Checkbox fork showed an error only as colour plus a separate alert; TalkBack did not hear it with the control | high | The error is also the row's content description, so the merged row reads label, error, state |
| `Menu.android.tsx` left `DropdownMenu` popup clipping on; `MenuView` turns it off because a clipped popup detaches from an anchor near the bottom of an edge-to-edge window | medium | `properties={{ clippingEnabled: false }}` |
| The Select picker on Android took no accessible name; `aria-label` stayed on the wrapper | medium | `html/dom.android.tsx` passes it as the Picker's `accessibilityLabel` (universal Picker types). The shared `dom.native.tsx` still has the gap on iOS; noted for W3b |
| `SheetSurface` sits in a Compose `Column` without `RNHostView` | medium | Kept: it is what the universal `BottomSheet` does (`src/universal/BottomSheet/index.android.tsx`). Inner `ScrollView` height NOT VERIFIED on device |
| "Close" (dialog with no actions) and "Drag handle" are English literals | medium | Kept for now: the base Dialog's own labels are English literals too, and neither component takes copy for them. Recorded for the i18n pass |
| Segmented buttons are 40 dp tall by Material's default | medium | Not changed; Material reaches 48 dp touch targets through its minimum interactive size. NOT VERIFIED on device |
| `ProgressBar` `role="meter"` has no Compose counterpart | low | Documented in the fork: announced as progress |
| `YearGrid.android.tsx` ignores `step`, `onStepChange` and `yearGroupLabel` | low | Intended (decision in `INVENTORY.md`, W3a item 7) and documented in the file |

The reviewer also confirmed: no double toggle on Switch or Checkbox (`nativeClickable` is false when `onCheckedChange` is omitted, `Switch/index.js:22`, `Checkbox/index.js:11`); every modifier and slot shape exists as used; the explicit `.tsx` imports are needed because `./BottomSheet` from `BottomSheet.android.tsx` would resolve to itself; Metro picks `native-input.native.android.tsx` for `./native-input.native`; the local `SelectBase` export overrides the `export *` in both Metro's and Babel's transforms.

PR #56 bot reviews:

| Reviewer | Finding | Resolution |
| --- | --- | --- |
| Codex (`BottomSheet.android.tsx:38`) | Reopening while the close animation runs left the controlled sheet hidden: `hide()` cannot be called back and nothing showed the sheet again | The fork tracks the pending close and remounts the sheet under a new key when `open` turns true during it. The universal `BottomSheet` it replaces has the same gap |
| Devin (`SegmentedControl.android.tsx:32-42`) | Below Android 12 in light mode, the Game and Hybrid lab `Panel` (`packages/app/screens/parts.tsx:31-38`) stays night, and the Material segments draw light-scheme labels on it | `MaterialHost` now takes its scheme from Uniwind (`useUniwind().theme`), which honours `NightScope`, so a control inside a night facade draws its dark scheme. **Open:** `Panel` does not wrap its children in `NightScope`. That one-line change is in a base file outside this lane and is reported to the lead; until it lands, the lab panels keep the issue on Android below 12 in light mode. The same applies to the Switch on the Hybrid lab |

Not reviewed: on-screen rendering, TalkBack output and dynamic colour against the fallback (no device run; see `DEVICES.md`).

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
| The Select picker in `html/dom.native.tsx` had no accessibility name on iOS: `aria-label` stayed on the wrapper `Div` | W3a, raised by the lead after #56 | The universal `Picker` now gets `accessibilityLabel={props['aria-label']}`, as `dom.android.tsx` does, and `enabled={!disabled}`, so a disabled Select no longer opens a menu that ignores the pick. NOT VERIFIED with VoiceOver |

Product decisions (`product-decisions` skill), recorded in `INVENTORY.md`:

- **YearGrid: BUILD on a menu `Picker`.** `DatePicker` was rejected: it always holds a full date and always has one selected, and YearGrid's contract is a year with no implicit selection. Dropping the component was rejected: it is exported from `@acme/ui`, and the other lanes own its Android and web forms.
- **ConfirmDestructive: stays type-to-confirm, in the sheet.** A `ConfirmationDialog` cannot hold the typed field or the reason Select, and removing them would drop the safeguard G8 asks for.
- **Select and text field Hosts: DEFER.** They sit in the fixed night well, and the light-scheme tint on it is 2.73:1 by the WCAG formula. Blocker: a measured "tint on night well" row in `native-contrast.ts`.

Not reviewed: on-screen rendering and VoiceOver (no device run; see `DEVICES.md`).

## W3c (web native controls)

One review pass by an `ecc:react-reviewer` subagent over the staged diff, before the first commit. It found no critical issues. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| The drawer called `close()` when `open` went false and stayed drawn as a fixed layer for the exit: outside the top layer, the page was live, scroll unlocked and the box swallowed clicks | high | The drawer stays modal until the exit timeline ends; `close()`, the scroll unlock and the focus return run when it unmounts |
| The drawer's document-level Escape handler also closed the drawer when Escape was meant for a Dialog opened on top of it | high | The Escape branch is gone; `cancel`, which the browser fires on the topmost modal only, calls `onClose` |
| With `showModal()` the right rail is inert while the drawer is open; before, it stayed clickable | medium | Decided, see below; no code change |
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

Decision, rail under the modal drawer (product-decisions: BUILD as shipped, decided by the program lead on 2026-11-29). While the modal drawer is open the right rail is inert: `showModal()` makes everything outside the `<dialog>` inert, as Material's modal navigation drawer blocks the content behind its scrim. The rail stays visible, uncovered and unmoved, which is what the navigation spec asks for. A click on the rail lands on the dialog box and closes the drawer, so reaching a rail item takes one more click than in W2, where the rail stayed clickable under `aria-modal`. The component comment in `KineticDrawer.web.tsx` describes this. Revisit only if the drawer gains a non-modal (standard) mode.

Bot reviews on #54:

| Finding | Source | Resolution |
| --- | --- | --- |
| A controlled Select with no matching value (ConfirmDestructive's reason starts unset) showed the first option, and picking it fired no change, so the confirm button stayed disabled | Codex P2, Devin | When no option holds the value, the select renders an empty, disabled, hidden option for it, so the field shows nothing and the first real pick fires a change. The `States` story checks this on an "Unset" field |
| In the customizable picker, hover or focus on the selected row replaced its tone face with `ink-800` and kept the dark label (1.41:1) | Devin | The highlight rules skip `:checked`, so the selected row keeps its face; its focus outline takes the face's ink colour (the measured "night on orange face" and "white on royal face" pairs) |

Merge with W3a (#56) and W3b (#55): their `Dialog.android.tsx` and `Dialog.ios.tsx` import `DialogProps` from `./Dialog.tsx`. With `Dialog.tsx` re-exporting from `Dialog.types.ts` and `dialog-card.tsx`, the `no-barrel-files/prefer-source-imports` rule failed lint on the merged tree. `Dialog.tsx` now defines `DialogProps`, `DialogCardProps` and `DialogCard` itself, and `Dialog.types.ts` is gone; the public names and props are unchanged.


## W3 follow-ups (Panel night scheme, DataTable checkbox)

One review pass by an `ecc:react-reviewer` subagent over the diff after the first commit. No critical or high findings. Each finding and what was done:

| Finding | Severity | Resolution |
| --- | --- | --- |
| The neon box's root is `self-start`, so it sat against the left padding of the select cell on web, PICO and Quest, while iOS and Android centred | medium | `selectBox` passes `className="self-center"`; the root slot merges it over `self-start` |
| Every row box was named "Select row", which reads the same N times once the visible text is gone | medium | A row's box is named after its first cell when that is a string or number ("Select usr_01JX4K2"), else "Select row". The story finds each row box by that name |
| Android: a mixed box with a visible label reads the label twice (content description, then the text) | low | Not changed. `@expo/ui` 58.0.30 has no `clearAndSetSemantics` or hide modifier (`jetpack-compose/modifiers/index.d.ts`), and the kit's only mixed box hides its label. The comment in `Checkbox.android.tsx` says so |
| iOS `useSwiftUIColors` follows Uniwind's theme, which equals the system scheme only while adaptive themes stay on | low | Nothing calls `Uniwind.setTheme` (`git grep -n "setTheme(" -- apps packages` finds only the comment in `use-swiftui-colors.ios.ts`); Android's `MaterialHost` already reads the same source. On-device check listed in `DEVICES.md` |
| The `Selection` story's header box lives in the visually hidden header row if the story falls into the records layout | low | Not changed; the story renders the table layout at its width and `getByRole` finds the box either way |

Browser checks (storybook vitest, headless Chromium): the `DataTable` `Selection` story checks that the select column is checkboxes named per row with no visible label text, that the header is `aria-checked="mixed"` over one of three rows, and that select all, clear all and one row press update the rows and the header. The `Checkbox` `States` story checks a mixed box and a box-only box. Red-green: with `main`'s `DataTable.tsx` and `cards/NeonCheckbox.tsx`, both stories fail (2 of 13 tests in the two files); with this branch, 13 of 13 pass.

NOT VERIFIED: TalkBack and VoiceOver on the new column; the Panel scheme on screen (`DEVICES.md`).
