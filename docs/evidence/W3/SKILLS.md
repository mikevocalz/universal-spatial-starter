# W3 skills ledger (native control roles, contract PR)

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `expo:expo-ui` | Claude plugin `expo` 1.13.9 | Which layer (universal, `swift-ui`, `jetpack-compose`) owns each control; the universal `Host` lacks `colorOverrides` | `docs/evidence/W3/INVENTORY.md` |
| `expo:expo-ui-jetpack-compose` | Claude plugin `expo` 1.0.0 | Read the installed `.d.ts` files: `MaterialColors`, `isDynamicColorAvailable`, `Host` `colorOverrides` and `seedColor`, the Compose control exports | `packages/theme/native-roles.ts`, `INVENTORY.md` replacement column |
| `expo:expo-ui-swift-ui` | Claude plugin `expo` 1.0.0 | `Host` `seedColor`, `tint`, `foregroundStyle`, `ShapeStyle`, `pickerStyle`, `Alert`, `ConfirmationDialog`, `Toggle`, `ProgressView` | `SWIFTUI_COLORS`, `INVENTORY.md` |
| `ecc:design-system` | ECC plugin 2.2.3 | One semantic layer feeding both toolkits; the role table is generated, not hand-typed | `native-roles.ts`, `contrast-docs.ts`, `docs/design/CONTRAST.md` |
| `accessibility` | `~/.claude/skills/accessibility` | SC 1.4.3, 1.4.6 and 1.4.11 thresholds per pair; decorative rows carry a reason | `native-contrast.ts`, `native-roles.test.ts` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Red-green on the AA test (remapping `onPrimary` to `structure` failed 6 subtests and the override test; restoring it passed); every gate exit code read from its log | `PERF.md`, PR body |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Commit message, PR body, this folder, the CONTRAST.md prose | PR body, `docs/evidence/W3/` |

## W3a (Android Compose controls)

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `expo:expo-ui-jetpack-compose` | Claude plugin `expo` 1.0.0 | Every Compose component, slot and modifier read from the installed `.d.ts` before use; Material Symbols as XML vector assets for `Icon` | `packages/ui/*.android.tsx`, `packages/ui/material-symbols/` |
| `expo:expo-ui` | Claude plugin `expo` 1.13.9 | The universal `Host` on Android is the Compose `Host`; universal components (Collapsible, List, Picker, TextInput) re-hosted in `MaterialHost` | `material-host.android.tsx`, `Collapsible.android.tsx`, `List.android.tsx`, `html/dom.android.tsx` |
| `kotlin` | `~/.claude/skills/kotlin` | Read the `@expo/ui` Kotlin (`CheckboxView.kt`, `ModalBottomSheetView.kt`) to confirm `nativeClickable` and the drag-handle slot; no Kotlin was written | `Switch.android.tsx`, `Checkbox.android.tsx`, `BottomSheet.android.tsx` |
| `native-module-helper` | `~/.claude/skills/native-module-helper` | Decided no new native module: every control exists in `@expo/ui` | INVENTORY.md W3a list |
| `accessibility` | `~/.claude/skills/accessibility` | Toggleable rows with roles, content descriptions for slider, progress, picker and checkbox errors, 48 dp minimum rows (SC 4.1.2, 1.3.1, 2.5.5) | the forks; `DEVICES.md` checks |
| `product-decisions` | `~/.claude/skills/product-decisions` | YearGrid (native Select, DatePicker rejected), Snackbar (struck for `notify`), Material Symbols on kit buttons (deferred), DataTable row checkbox (blocked on a base edit) | INVENTORY.md W3a items 2, 7, 11, 12 |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every gate exit code read from its log; device checks left NOT VERIFIED | `PERF.md`, `DEVICES.md`, PR body |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Docblocks, this folder, commit message, PR body | `docs/evidence/W3/`, PR body |

## W3b (Apple controls)

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `expo:expo-ui-swift-ui` | Claude plugin `expo` 1.0.0 | Every component and modifier checked against the installed 58.0.30 `.d.ts` files (`Toggle`, `Picker`, `Alert`, `ConfirmationDialog`, `ProgressView`, `Gauge`, `DatePicker`, `pickerStyle`, `gaugeStyle`, `progressViewStyle`, `tag`, `frame`, `accessibilityLabel`); `Alert.swift` read for how the trigger slot presents | `packages/ui/*.ios.tsx`, `packages/ui/progress/*.ios.tsx` |
| `expo:expo-ui` | Claude plugin `expo` 1.13.9 | Host from the `@expo/ui` root; platform trees kept in `.ios.tsx` files | `KitHost.tsx`, `KitHost.ios.tsx` |
| `swift` | `~/.claude/skills/swift` | One type per file kept; no queues, locks or sleeps added; the tint is a plain `@Field` read in `body` | `apps/mobile/modules/native-navigation/ios/{Rail,Drawer}/*.swift` |
| `native-module-helper` | `~/.claude/skills/native-module-helper` | The rail and drawer props stay one batched prop set per view; the tint rides the existing records instead of a new module method | `native-nav-records.ts`, `RailProps.swift`, `DrawerProps.swift` |
| `accessibility` | `~/.claude/skills/accessibility` | SC 1.4.11 for the tint on tracks; the night-well tint measured by hand at 2.73:1 and deferred; accessibility labels where SwiftUI hides a label (segmented picker, slider nameplate, progress) | `INVENTORY.md` item 7, `*.ios.tsx` |
| `product-decisions` | `~/.claude/skills/product-decisions` | YearGrid: BUILD on a menu `Picker`, not `DatePicker` and not dropped; the Select and text field Hosts: DEFER, blocker named | `INVENTORY.md` items 6 and 7, `REVIEW.md` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every gate exit code read from its log before it was written down | `PERF.md` (W3b), PR body |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Commit message, PR body, this folder's W3b sections | PR body, `docs/evidence/W3/` |

## W3c (web native controls)

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `accessibility` | `~/.claude/skills/accessibility` | SC 4.1.2 (one dialog role, names from `<label for>` and `aria-label`), 2.4.3 focus return, 1.4.11 for the picker focus outline (3.04:1 light) | `Dialog.web.tsx`, `Select.web.tsx`, `CONTRAST.md` row "focus outline on highlighted picker row" |
| `ecc:frontend-a11y` | ECC plugin 2.2.3 | Label and error wiring on the Select; modal focus in and out; decorative scrim `aria-hidden` and not focusable | `Select.web.tsx`, `Dialog.web.tsx` |
| `ecc:react-patterns` | ECC plugin 2.2.3 | Mount the open dialog as its own component so its layout effect owns `showModal()` and cleanup; no derived state | `Dialog.web.tsx` |
| `frontend-patterns` | `~/.claude/skills/frontend-patterns` | Platform fork by file extension, shared surface module, props kept in the base file the forks import | `dialog-card.tsx`, `Dialog.tsx`, `progress/progress-root*.tsx` |
| `ecc:motion-patterns` | ECC plugin 2.2.3 | Modal rules (focus trap, Escape, scroll lock, role); exit plays before unmount | `KineticDrawer.web.tsx`, `modal-scroll-lock.web.ts` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Red-green on the story checks; every gate exit code read from its log | `REVIEW.md`, `PERF.md` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | This section, the other W3c sections, code comments, commit message, PR body | `docs/evidence/W3/` |
