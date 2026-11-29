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
