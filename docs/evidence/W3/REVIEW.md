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
