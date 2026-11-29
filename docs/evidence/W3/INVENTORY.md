# W3 control inventory

Every control in `packages/ui`, `packages/app` and `apps/*`, with what iOS, Android and web render today. Taken from `main` at `4853ba0` (after W2c, #52). This is the W3a (Android) and W3b (Apple) work queue.

- **Native**: an `@expo/ui` SwiftUI or Compose component, or a React Native core control backed by the OS.
- **Imitation**: the control is drawn from `View`, `Pressable` and `Text` on a platform that has the real one. Law 7 ("Native means native", `ATELIER-MASTER-PROMPT-v2.md` §5) forbids these.
- **Web**: a real HTML control (`<input>`, `<select>`, `<dialog>`, `<button role=...>`) counts as native on web.

Platform resolution follows Metro's extension order (`.ios`/`.android`, then `.native`, then the bare file) and Next's (`.web`, then the bare file). `Switch.tsx`, `Slider.tsx`, `Select.tsx`, `Menu.tsx` and `SegmentedControl.tsx` are type anchors that re-export the web fork; devices never load them.

API names in the "Native replacement" column are the exports of the installed `@expo/ui` 58.0.30 (`node_modules/@expo/ui/build/<toolkit>/<Component>/index.d.ts`). The W3a and W3b lanes confirm props against those files and the [Compose](https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/) and [SwiftUI](https://docs.expo.dev/versions/latest/sdk/ui/swift-ui/) docs before use.

## Imitations to replace

Each row is one implementation. "Reached by" lists the callers outside stories; "stories only" means nothing in `packages/app` or `apps/*` renders it today, and "kit only" means another kit component uses it but no app screen does. Every row is exported from `@acme/ui`, so a new screen could pick any of them up.

| # | Control | File (what it draws) | iOS | Android | Web | Reached by | Native replacement |
|---|---|---|---|---|---|---|---|
| 1 | Switch | `packages/ui/Switch.native.tsx:12` and `Switch.web.tsx` both return `NeonSwitch` (`packages/ui/cards/NeonSwitch.tsx:61-78`, a `Pressable role="switch"` around a track `View` and a Kinetrell thumb) | imitation | imitation | web (`<button role="switch">`) | `packages/app/screens/HybridScreen.tsx`; kit `packages/ui/form.tsx` | iOS `Toggle` (`swift-ui/Toggle`); Android `Switch` (`jetpack-compose/Switch`) |
| 2 | Checkbox | `packages/ui/Checkbox.tsx:17` (native fallback) and `Checkbox.web.tsx` return `NeonCheckbox` (`cards/NeonCheckbox.tsx:58-75`, a `Pressable role="checkbox"` with a drawn box and a "✓" glyph) | imitation | imitation | web (`<button role="checkbox">`) | kit only: `packages/ui/form.tsx`, which no app screen renders | iOS has no checkbox: `@expo/ui`'s universal `Checkbox` renders a SwiftUI `Toggle` (`src/universal/Checkbox/index.ios.tsx`), and a checklist row uses a checkmark in a `List`. Android `Checkbox` (`jetpack-compose/Checkbox`) |
| 3 | Segmented control | `packages/ui/SegmentedControl.native.tsx:8` re-exports `SegmentedControl.web.tsx:69-96` (a `View role="radiogroup"` of `Pressable role="radio"`) | imitation | imitation | web (ARIA radios on buttons) | `packages/app/screens/GameScreen.tsx`, `HybridScreen.tsx` | iOS `Picker` with `pickerStyle('segmented')` (`swift-ui/Picker`, `swift-ui/modifiers/pickerStyle`); Android `SingleChoiceSegmentedButtonRow` + `SegmentedButton` (`jetpack-compose/SegmentedButton`). `packages/ui/native.ts:33` already exports `@expo/ui/community/segmented-control` and nothing uses it |
| 4 | Dialog (alert and confirm card) | `packages/ui/Dialog.tsx:141-202` draws the card inside a transparent RN `Modal` (`:232`) with a `Pressable` scrim (`:244`); the card is a `View role="dialog"` (`:160`) | imitation | imitation | imitation (no `<dialog>`) | kit only: `packages/ui/ResponsiveDialog.tsx` (expanded widths) and `packages/ui/notify-modal.tsx`; no app screen renders either | iOS `Alert` and `ConfirmationDialog` (`swift-ui/Alert`, `swift-ui/ConfirmationDialog`); Android `AlertDialog` (`jetpack-compose/AlertDialog`) |
| 5 | Confirm destructive | `packages/ui/ConfirmDestructive.tsx:3-6` composes ResponsiveDialog, TextField, Select and Button | follows #4 | follows #4 | follows #4 | stories only | follows #4 (iOS `ConfirmationDialog` with a destructive role; Android `AlertDialog`) |
| 6 | Table row checkbox | `packages/ui/DataTable.tsx:393-402` (`Pressable role="checkbox"` with a "✓" `Text`) | imitation | imitation | web | stories only | follows #2. Done in W3 follow-ups: renders the kit `Checkbox` |
| 7 | Progress bar | `packages/ui/progress/ProgressBar.tsx:165` (drawn `View`s with `role="progressbar"` from `progress-model.ts`) | imitation | imitation | imitation (no `<progress>`) | stories only | iOS `ProgressView` (`swift-ui/ProgressView`); Android `LinearProgressIndicator` (`jetpack-compose/Progress`) |
| 8 | Circular progress | `packages/ui/progress/CircularProgress.tsx:128` | imitation | imitation | imitation | stories only | iOS `ProgressView` (circular style); Android `CircularProgressIndicator` |
| 9 | Loaders | `packages/ui/progress/ArrowLoader.tsx`, `RainLoader.tsx`, `TurbineLoader.tsx` (Kinetrell-animated `View`s) | imitation | imitation | imitation | stories only | iOS `ProgressView`; Android `LoadingIndicator` or `CircularProgressIndicator`. The busy state inside `Button.tsx:128` is already RN `ActivityIndicator` (native) |
| 10 | Year picker | `packages/ui/YearGrid.tsx:74,85` (`Pressable role="radio"` grid) | imitation | imitation | web | stories only | iOS `DatePicker` (`swift-ui/DatePicker`); Android `DatePicker` or `DatePickerDialog` (`jetpack-compose/DatePicker`). The lane decides whether a year-only picker survives or the kit drops it |
| 11 | Tab bar (kit) | `packages/ui/TabBar.tsx:91,129-139` (`Pressable role="tab"`); `TabBarAccessory.tsx:61` | imitation | imitation | web | stories only | Already replaced in the app by `NativeTabs` (`apps/mobile/app/(tabs)/_layout.tsx`). Fence the kit `TabBar` to web (`TabBar.web.tsx`) or delete it so no native screen can pick it up |
| 12 | Rail and drawer tint (iOS) | `apps/mobile/modules/native-navigation/ios/Rail/RailItemButton.swift:19,25` and `Drawer/DrawerRow.swift:23-24` read `.tint` / `Color.accentColor` for the selected item and the system `.secondary` for idle labels, and nothing passes an ATELIER tint into the views (`packages/app/navigation/NativeRail.ios.tsx`, `NativeDrawer.ios.tsx`) | native control, system-blue selection | n/a | n/a | `packages/app/screens/shell/NativeShell.tsx` | Not an imitation: the view is SwiftUI. The selected item falls back to the system accent instead of `SWIFTUI_COLORS.tint`; on-screen colour NOT VERIFIED |

**Count, iOS:** 11 imitations (rows 1-11). 2 are on app screens today (Switch in `HybridScreen.tsx`, SegmentedControl in `GameScreen.tsx` and `HybridScreen.tsx`); Checkbox and Dialog are used inside the kit; the other 7 are stories only. Row 12 is a native view with the wrong tint.

**Count, Android:** 11 imitations (rows 1-11), the same split.

**Count, web:** 6 drawn where HTML has the element: Dialog (#4, no `<dialog>`), progress bar, circular progress and loaders (#7-9), the web `Select` (`packages/ui/Select.web.tsx:115-160` draws a `role="combobox"` and `role="listbox"` instead of `<select>`; `html/dom.web.tsx:65` has a `<select>` primitive it does not use) and `KineticDrawer` (`packages/ui/motion-recipes/KineticDrawer.web.tsx:84-90`, a `<div role="dialog" aria-modal>`). The W2 spec asks for a Kinetrell-animated panel there, so the drawer's markup is a web-lane call, not W3a/W3b.

## Already native

| Control | File | iOS | Android | Web | Reached by |
|---|---|---|---|---|---|
| Bottom sheet | `packages/ui/BottomSheet.tsx:3,130` (`BottomSheet` from `@expo/ui`) | SwiftUI sheet | Compose `ModalBottomSheet` | `<dialog>` from `@expo/ui/build/web/BottomSheetDialog`, opened non-modal with `show()` | `packages/app/screens/NativeScreen.tsx`, `ResponsiveDialog.tsx` (compact widths) |
| Menu | `packages/ui/Menu.native.tsx:3` (`MenuView` from `@expo/ui/community/menu`); web `Menu.web.tsx:39-70` | SwiftUI `Menu` / `ContextMenu` | Compose `DropdownMenu` | `<details>`/`<summary>` around a drawn item list | stories only (WebShell's `Menu` import is the icon) |
| Slider | `packages/ui/Slider.native.tsx:2-3` (iOS), `Slider.android.tsx:3` (Android), `Slider.web.tsx:44-52` | SwiftUI `Slider` | Compose `Slider` | `<input type="range">` | `HybridScreen.tsx`, `packages/ui/audio/PlayerShell.tsx` |
| Select / picker | `packages/ui/Select.native.tsx` to `html/dom.native.tsx:13,57-67` (`Picker` from `@expo/ui`) | SwiftUI `Picker` | Compose picker | imitation, see web count | `form.tsx`, `Pagination.tsx`, `ConfirmDestructive.tsx` |
| Text field, textarea, search field | `packages/ui/html/native-input.native.tsx:4,128-145` (`TextInput` from `@expo/ui`); web `html/dom.web.tsx:188,205` | SwiftUI `TextField` | Compose `TextField` | `<input>`, `<textarea>` | `TextField.tsx`, `Textarea.tsx`, `SearchBar.tsx`, `NativeScreen.tsx` (via `@acme/ui/tw`) |
| Tab bar (app) | `apps/mobile/app/(tabs)/_layout.tsx` (`NativeTabs` from `expo-router/native-tabs`) | UITabBar | Material bottom navigation | WebShell `<nav>` | the mobile app |
| Rail and drawer | `packages/app/navigation/NativeNavigation.android.tsx`, `NativeRail.ios.tsx`, `NativeDrawer.ios.tsx` | SwiftUI views we own (W2b) | Compose `NavigationRail` and `ModalDrawerSheet` (W2a) | `<nav>`, Kinetrell drawer | `NativeShell.tsx` |
| Modal container | `packages/ui/Modal.tsx:3,16` (RN `Modal`) | UIKit presentation | Android `Dialog` window | react-native-web portal | `Dialog.tsx`, `Lightbox.tsx`, `packages/camera/lab-ui.tsx` |
| Busy spinner | `packages/ui/Button.tsx:3,128`, `AuthProviderButton.tsx:3,98` (RN `ActivityIndicator`) | UIActivityIndicatorView | ProgressBar | CSS spinner from react-native-web | buttons |

## Drawn on purpose (no native control to swap in)

| Control | File | Why it stays drawn |
|---|---|---|
| Button, IconButton, LinkButton | `packages/ui/press-scale.native.tsx:9,38` (RN `Pressable`); web `<button>` (`html/dom.web.tsx:93-108`) | Pressable is the RN button primitive, and the kit look is the brand. Ripple on Android is a W3a call: `android_ripple` on the Pressable, or the Compose `Button` (exported at `packages/ui/native.ts:10`, unused) |
| Lightbox | `packages/ui/Lightbox.tsx:84` | A full-screen photo viewer on an RN `Modal`; neither toolkit has one |
| Toast | `packages/ui/notify.native.tsx:3` (`sonner-native`), `notify.web.tsx:4` (`sonner`), card `ToastCard.tsx` | iOS has no system toast. Android has Compose `Snackbar` (`jetpack-compose/Snackbar`); W3a decides whether `notify` uses it. `Toaster` is mounted in no app today |
| Quantity stepper, swatch radios | `packages/app/storefront/parts.tsx:62-87`, `packages/app/screens/IndexHome.tsx:20-31`, `IndexProduct.tsx:40-57` | Reached only from `apps/web/app/labs/directions/` and render real `<button>`s there. When the bag and product page reach native, the stepper maps to SwiftUI `Stepper`; Material 3 has no stepper |
| Card slider | `packages/ui/cards/CardSlider.native.tsx` / `.web.tsx` | A carousel, not a value slider |

## Colour roles (this PR)

`packages/theme/native-roles.ts` is the token map both lanes read. Its contrast report is the "Native control roles" section of `docs/design/CONTRAST.md`.

- Compose: platform Hosts from `@expo/ui/jetpack-compose` take `colorOverrides={materialColorOverrides(scheme)}` when `isDynamicColorAvailable` is false (dynamic colour on Android 12+, ATELIER below). The universal `Host` from `@expo/ui` has `seedColor` but no `colorOverrides` (`build/universal/Host/types.d.ts`), so a control that needs exact roles uses the Compose Host.
- SwiftUI: `<Host seedColor={swiftUIColors(scheme).tint}>`, labels through `foregroundStyle`, `.borderedProminent` faces with `prominentFill` and `onProminent`.
- `packages/app/navigation/native-nav.ts` (`nativeNavPalette`) now reads `MATERIAL_ROLES`, so the W2 rail and drawer and the W3 controls share one map.
- `Slider.android.tsx` and `Slider.native.tsx` still colour the slider from the kit tone table (`toneHex`, `palette.ink`), not from the roles. Both lanes move them.

## Proposed split

**W3a (Android, Compose):** status after the W3a PR. "Done" means the code is in and compiles (`PERF.md`, W3a section); nothing here was looked at on a device (`DEVICES.md`).

1. [x] Switch: `Switch.android.tsx` on the Compose `Switch`, label and switch in one `toggleable` row (role switch, 48 dp minimum height), Material Symbols check in the checked thumb (`packages/ui/material-symbols/`).
2. [x] Checkbox: `Checkbox.android.tsx` on the Compose `Checkbox`, same row pattern (role checkbox); an error paints the box in the `error` role. [x] DataTable's row checkbox: done in the W3 follow-up PR. `selectBox` in `packages/ui/DataTable.tsx` renders the kit `Checkbox` with `hideLabel`, which on Android is a Compose `TriStateCheckbox` with the label as its content description (see "W3 follow-ups" below). Before that it was drawn inline (`DataTable.tsx:393-402` at `c76f661`), which this lane left for the owner of the base file.
3. [x] Segmented control: `SegmentedControl.android.tsx` on `SingleChoiceSegmentedButtonRow` + `SegmentedButton`. `aria-label` becomes the row's content description; `aria-labelledby` has no Compose equivalent (no element ids).
4. [x] Dialog: `Dialog.android.tsx` on `AlertDialog` (title, text and confirm slots; kit `children` and `actions` through `RNHostView`). `ResponsiveDialog` and `notify.modal` keep their API and reach it unchanged. `DialogCard`, the inline story surface, stays the facade.
5. [x] Confirm destructive: no fork. It composes `ResponsiveDialog`, so it renders the Compose `AlertDialog` from the `medium` width class up and the Compose `ModalBottomSheet` at `compact`.
6. [x] Progress: `ProgressBar.android.tsx` and `CircularProgress.android.tsx` on `LinearProgressIndicator` and `CircularProgressIndicator`; `ArrowLoader`, `RainLoader` and `TurbineLoader` on the Expressive `LoadingIndicator` (`progress/MaterialLoader.android.tsx`).
7. [x] YearGrid, decided (product-decisions: BUILD the native replacement, DatePicker rejected). Material 3 has no year-only picker, and `DatePicker` returns a full date (`@expo/ui/jetpack-compose` DatePicker/index.d.ts, `onDateSelected: (date: Date | null)`), so it would make the user pick a day the component throws away. `YearGrid.android.tsx` renders the kit `Select` (a Compose picker) with one entry per year, newest first, and a first entry that selects nothing, so `value: null` still means no default. The decade step has no Android counterpart. The kit grid stays for iOS and web until W3b and W3c decide; dropping the component would delete a base file shared by all three lanes.
8. [x] Roles: `material-host.android.tsx` (`MaterialHost`) applies `materialColorOverrides(scheme)` when `isDynamicColorAvailable` is false. Its scheme is Uniwind's: the system scheme, or dark inside a `NightScope`. Every kit Compose Host on Android now goes through it: Switch, Checkbox, SegmentedControl, Dialog, BottomSheet, Slider, the progress family, `Collapsible.android.tsx`, `List.android.tsx`, `Menu.android.tsx` (Compose `DropdownMenu`; the community `MenuView` builds its own Host with only a `colorScheme`), the Select picker (`html/dom.android.tsx`) and the text fields (`html/native-input.native.android.tsx`). `Slider.android.tsx` no longer passes tone colours; the theme paints it.
9. [x] Bottom sheet: `BottomSheet.android.tsx` hosts `ModalBottomSheet` directly with a `DragHandle` slot drawn in `outline`, 32 x 4 dp, the pair the CONTRAST.md row measures.
10. [x] Ripple: `press-scale.android.tsx` (Button, IconButton, AuthProviderButton) adds `android_ripple` in the foreground, the page text colour at Material's 10% pressed state layer, on top of the Kinetrell press spring.
11. [ ] Material Symbols on kit buttons: **deferred**. The kit's button icons are lucide SVGs drawn in React Native views (`packages/ui/icons.native.tsx`, 110 icons). A Material Symbol on Android renders through the Compose `Icon`, which needs a Compose Host per glyph, or through a symbols font the kit does not ship. Either choice rewrites the icon module every platform shares, so it is a design-system decision, not a W3a fork. Material Symbols are used inside the Compose controls this PR draws (the switch thumb).
12. [x] Snackbar, decided (product-decisions: STRIKE for `notify`). `notify` stays on sonner-native on Android. `SnackbarHostRef` exposes only `showSnackbar` (`@expo/ui/jetpack-compose` Snackbar/index.d.ts), so `notify.dismiss(id)` and the update-in-place by `id` that turns a `loading` toast into `success` have no Compose equivalent, and a loading snackbar with `duration: 'indefinite'` could never be closed. `Toaster` is mounted in no app today, so nothing on screen changes. The decision can be revisited if `@expo/ui` adds a dismiss to the host ref.

**W3b (Apple, SwiftUI):** status after the W3b PR. Code and builds only; nothing below was seen on a screen (`DEVICES.md`).

1. [x] Switch: `Switch.ios.tsx` on `Toggle`.
2. [x] Checkbox: `Checkbox.ios.tsx` on `Toggle`, as `@expo/ui`'s universal `Checkbox` does on iOS. DataTable's row checkbox now resolves to `Checkbox.ios.tsx` (W3 follow-ups, below).
3. [x] Segmented control: `SegmentedControl.ios.tsx` on `Picker` + `pickerStyle('segmented')`.
4. [x] Dialog: `Dialog.ios.tsx`. Title, description and buttons go to `Alert`, or to `ConfirmationDialog` when a `danger` action is offered on a compact window; a dialog with a body (`children`) goes to the SwiftUI sheet, because an alert holds only text and buttons. ConfirmDestructive keeps its type-to-confirm field and reason Select (G8), so it always has a body and lands in the sheet. The choice is `appleDialogSurface` in `packages/ui/dialog-actions.ts`. `BottomSheet.ios.tsx` wraps the kit sheet surface in `RNHostView`, which the SwiftUI sheet needs before React Native views inside it receive taps; that also covers ResponsiveDialog's compact path and `NativeScreen.tsx`.
5. [x] Progress and loaders: `progress/*.ios.tsx` over `progress/SystemProgress.ios.tsx`. No value is the system spinner (`ProgressView`); a value is a linear `ProgressView`; a `meter` is a `Gauge` (`linearCapacity`); CircularProgress and TurbineLoader with a value are a ring `Gauge` (`circularCapacity`), because a circular `ProgressView` on iOS spins whatever its value.
6. [x] YearGrid, decided: kept, on a SwiftUI menu `Picker` per step (`YearGrid.ios.tsx`), not `DatePicker`. `DatePicker` always holds a full date and always has one selected; YearGrid picks a year and must start with none (`value: null`). Not dropped: it is exported from `@acme/ui` and W3a and W3c have their own forks to decide. Recorded in `REVIEW.md` (W3b).
7. [x] Roles, with one deferral. `KitHost` (`packages/ui/KitHost.tsx`, Apple fork `KitHost.ios.tsx`) sets `seedColor` from `swiftUIColors(scheme).tint` and `colorScheme` to the same scheme. Every new SwiftUI control uses it, and so do `Collapsible.native.tsx` and `List.native.tsx`; on Android `KitHost` is the plain Host, so nothing changes there. Rail and drawer: `nativeNavTint(scheme)` (`packages/app/navigation/native-nav.ts`) goes through `railNativeProps` and `drawerNativeProps` as `tint`, and `RailView` and `DrawerView` apply it; `DrawerRow.swift` fills the selected row from `.tint` instead of `Color.accentColor`. Slider: `Slider.ios.tsx` takes the Host tint; `Slider.native.tsx` is left for targets with no Apple or Android fork. Deferred: the Hosts in `html/dom.native.tsx` (Select's `Picker`) and `html/native-input.native.tsx` (text fields). Both sit in the kit's fixed night well (`bg-ink-950`), SwiftUI draws the menu picker's label in the tint, and the light-scheme tint on that well is not a measured pair in `native-contrast.ts` (by the WCAG formula, `accent` light #4A5A42 on ink 950 #00041C is 2.73:1, under 4.5:1 for text; worked by hand, not a generated row). They take `KitHost` once a "tint on night well" row passes.

**Either lane, agreed first:** the kit `TabBar` is fenced to web or deleted (row 11).

**Not in W3a/W3b:** the web rows (Dialog `<dialog>`, `<progress>`, the web `Select` on `<select>`, `KineticDrawer` markup).

## W3c: web rows

Each web imitation from the "Count, web" list, with what web renders now. Checked in headless Chromium by story `play` functions (storybook vitest); see `REVIEW.md` for what that covers.

- [x] Dialog (#4, web): `packages/ui/Dialog.web.tsx` renders a `<dialog>` opened with `showModal()`. The card moved to `packages/ui/dialog-card.tsx`; inside the `<dialog>` it drops its own `role="dialog"`. `Dialog.tsx` is the fallback where no platform file exists, and still defines `DialogProps` and `DialogCardProps` (unchanged), which the Android, iOS and web forks import as types.
- [x] Progress bar (#7, web): a `<progress>` (or `<meter>` for `role="meter"`) laid over the skyline, from `packages/ui/progress/progress-root.web.tsx`. Native keeps the View with ARIA props (`progress-root.tsx`).
- [x] Circular progress (#8, web): same root.
- [x] Loaders (#9, web): `ArrowLoader`, `RainLoader`, `TurbineLoader` use the same root. A loader with no value is a `<progress>` without `value`, the browser's indeterminate state.
- [x] Web `Select`: `packages/ui/Select.web.tsx` renders a `<select>` named by a `<label for>`. Where `appearance: base-select` ships, the picker is drawn as the kit dropdown panel (`selectPicker` in `select-look.ts`); elsewhere the browser's own picker opens.
- [x] `KineticDrawer`: the overlay is a `<dialog>` opened with `showModal()`. The Kinetrell timeline, the opener save, the Tab wrap and the focus return from #52 are kept.
- [x] Kit TabBar (#11): `TabBar.web.tsx` holds the bar; `TabBar.native.tsx` is a stub that throws on render; `TabBar.tsx` is the TS anchor. The `expo export` bundles for iOS and Android do not contain the bar (`PERF.md`). `TabBarAccessory` is not fenced: it is a pressable slab with no native counterpart, and stays a W3a/W3b call.

## W3 follow-ups

Two gaps the W3a and W3b PRs left, closed in one PR. Code, unit and browser checks only; on-device rows are in `DEVICES.md`.

- [x] Lab panel contrast. `Panel` (`packages/app/screens/parts.tsx`) is ink in both themes, but below Android 12 in light mode the Compose controls inside it (the Game and Hybrid segmented rows, the Hybrid switch and slider) drew the light scheme. Panel's body now sits in `NightScope` (exported from `@acme/ui`), so `MaterialHost` reads `dark` there, and carries `NIGHT_SCHEME` so the web tokens inside resolve dark too (`NightScope` renders nothing on web). iOS had the same gap: `KitHost.ios.tsx` read `useColorScheme()`, which ignores the scope. `use-swiftui-colors.ios.ts` now reads Uniwind's theme, as `MaterialHost` does. Outside a scope that is the system scheme, because nothing calls `Uniwind.setTheme` (`git grep -n "setTheme(" -- apps packages`), so iOS controls outside night facades are unchanged. Inside every `NightScope` (Panel, `Card`, `SolidPanel` on ink, the night `BottomSheet`, `DropZone`), SwiftUI controls now draw dark, matching Android.
- [x] DataTable row checkbox (row 6). `selectBox` renders the kit `Checkbox` with `hideLabel`, so `Checkbox.web.tsx` (the neon box), `Checkbox.ios.tsx` (SwiftUI `Toggle`, `labelsHidden()`) and `Checkbox.android.tsx` (Compose `TriStateCheckbox`) each draw the column. `Checkbox` gains two props: `hideLabel` (the label stays the accessible name) and `indeterminate`. The "Select all rows" box is indeterminate when some but not all visible rows are selected; a press selects all, as before. Web and the native fallback report `aria-checked="mixed"` and draw a dash; Android's `TriStateCheckbox` carries the mixed state to TalkBack; the iOS switch has no mixed state, so it shows off with the VoiceOver value "Mixed". Each row's box is named after the row's first cell when it is plain text ("Select usr_01JX4K2"), falling back to "Select row"; before, every row read "Select row". The select column is `w-16` (`w-20` on iOS, for the 51 pt switch). Browser checks: the `DataTable` `Selection` story and the `Checkbox` `States` story `play` functions (`REVIEW.md`).

## Theme default

`apps/mobile/app/_layout.tsx` no longer forces dark: `RootLayout` reads `useColorScheme()` and passes `semantic.bg[scheme]` to the stack (W1 decision 12, follow the system). `setThemePreference` (`packages/theme/switch.native.ts`) has no caller in `apps/` or `packages/`. Checked with `git grep -n setThemePreference -- apps packages` on this branch.
