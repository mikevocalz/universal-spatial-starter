# W3 device evidence (contract PR)

No simulator, emulator or device was run for this PR (devices come last in the ATELIER program). This PR changes no rendered control; the colours the W2 rail and drawer read are byte-identical to `main` (`packages/app/navigation/native-nav.test.ts`).

| Check | Status |
| --- | --- |
| Android 12+ controls keep the wallpaper palette | NOT VERIFIED |
| Android below 12 controls show the ATELIER roles | NOT VERIFIED |
| iOS controls take `SWIFTUI_COLORS.tint` | NOT VERIFIED (no control applies it yet; W3b) |
| iOS rail and drawer selection colour | NOT VERIFIED; `INVENTORY.md` row 12 expects the system accent today |
| Light and dark follow the system on device | NOT VERIFIED on screen; `apps/mobile/app/_layout.tsx` reads `useColorScheme()` and nothing calls `setThemePreference` |
| TalkBack and VoiceOver on replaced controls | NOT VERIFIED (W3a, W3b) |

## W3a (Android Compose controls)

No emulator or device was run for W3a; the program runs devices in one final pass. The Android build was compiled only (`PERF.md`, W3a section). Every on-screen and assistive-technology check below waits for that pass, on a device or emulator below Android 12 (the ATELIER roles) and one on 12 or later (dynamic colour).

| Check | Status |
| --- | --- |
| Switch, Checkbox, SegmentedControl, Slider render as Material 3 controls | NOT VERIFIED |
| Android 12+: controls take the wallpaper palette | NOT VERIFIED |
| Below Android 12: controls take `MATERIAL_ROLES` (`CONTRAST.md` Material 3 pairs) | NOT VERIFIED |
| Light and dark follow the system in every `MaterialHost` | NOT VERIFIED |
| Switch thumb shows the Material Symbols check when on | NOT VERIFIED |
| Dialog: `AlertDialog` opens, kit `children` and `actions` wrap inside it, back and outside tap follow `closeOnEscape` and `closeOnBackdrop` | NOT VERIFIED |
| ConfirmDestructive: typed field and reason Select work inside the `AlertDialog` (medium width and up) and the sheet (compact) | NOT VERIFIED |
| Bottom sheet: drag handle drawn in `outline`, sheet opens at the partial stop, closes with its animation | NOT VERIFIED |
| Menu: opens from the trigger, destructive item in `error`, popup stays on its anchor near the bottom edge | NOT VERIFIED |
| Progress, circular progress and the three loaders animate; determinate values move | NOT VERIFIED |
| YearGrid: menu of years, nothing selected until a year is chosen | NOT VERIFIED |
| Ripple on Button, IconButton and AuthProviderButton | NOT VERIFIED |
| TalkBack: switch and checkbox rows read label, state (and error); segmented row reads selection; slider name; picker name; progress content descriptions | NOT VERIFIED |
| Touch targets of 48 dp on rows and segments | NOT VERIFIED |
| 200% font scale on Compose labels | NOT VERIFIED |

## W3b (Apple controls)

No simulator or device was run (devices come last). The iOS app compiled for the simulator SDK (`PERF.md`, W3b); it was not installed or launched.

| Check | Status |
| --- | --- |
| Switch, Checkbox, SegmentedControl, Slider render as SwiftUI `Toggle`, `Picker` (segmented) and `Slider` | NOT VERIFIED on screen |
| Those controls draw in `SWIFTUI_COLORS.tint`, not system blue, in light and dark | NOT VERIFIED on screen |
| Dialog presents an `Alert`; a destructive one on iPhone presents a `ConfirmationDialog`; one with a body presents the sheet | NOT VERIFIED. The alert is attached to a zero-size trigger (`Dialog.ios.tsx`, `SystemDialogTrigger`); whether SwiftUI presents from it needs a run |
| Taps reach the kit close button and Buttons inside the SwiftUI sheet (`BottomSheet.ios.tsx`, `RNHostView`) | NOT VERIFIED on device |
| Dialog reports `onClose` once per dismissal | NOT VERIFIED on device; the guard is in `Dialog.ios.tsx` |
| ProgressBar, CircularProgress and the three loaders show the system spinner, bar or ring gauge | NOT VERIFIED on screen |
| YearGrid steps through a decade menu and a year menu, starting with no year | NOT VERIFIED on screen; the step and selection rules are covered by `year-picker-model.test.ts` |
| Rail and drawer selected item in the ATELIER tint | NOT VERIFIED on screen; the tint reaches the native props (`native-nav-records.test.ts`) and compiles in Swift |
| VoiceOver names, values and traits on every replaced control | NOT VERIFIED |
| Dynamic Type at the largest sizes on the replaced controls | NOT VERIFIED |

## W3c (web native controls)

No device, simulator or emulator was run. W3c changes web files; the native bundles change only in that `TabBar` resolves to a stub (checked in the `expo export` output, `PERF.md`) and the progress drawings render their root through `progress/progress-root.tsx`, which spreads the same `progressA11y` props as before.

| Check | Status |
| --- | --- |
| Web controls in headless Chromium (storybook vitest `play` checks) | verified, see `REVIEW.md` for scope |
| VoiceOver or NVDA on the web Dialog, Select, progress and drawer | NOT VERIFIED |
| Firefox, Safari | NOT VERIFIED |
| Customizable select picker drawn as the kit panel | NOT VERIFIED on screen; the rules are in the built CSS behind `@supports (appearance:base-select)` |
| Native progress accessibility unchanged on device | NOT VERIFIED on device |

## W3 follow-ups (Panel night scheme, DataTable checkbox)

No simulator, emulator or device was run (devices come last). The iOS and Android bundles were built with `expo export` only (`PERF.md`, W3 follow-ups).

| Check | Status |
| --- | --- |
| Android below 12, light mode: the Game and Hybrid segmented rows, the Hybrid switch and slider draw the dark Material roles inside `Panel` | NOT VERIFIED |
| Android 12+, light mode: the same controls take the dark wallpaper palette inside `Panel` | NOT VERIFIED |
| iOS light mode: SwiftUI `Toggle`, segmented `Picker` and `Slider` inside `Panel` draw the dark scheme and the dark tint | NOT VERIFIED |
| iOS light mode: SwiftUI controls inside `Card`, ink `SolidPanel`, the night `BottomSheet` and `DropZone` now draw dark (they did not before this PR) | NOT VERIFIED |
| iOS and Android: controls outside a `NightScope` still follow the system scheme | NOT VERIFIED on screen; Uniwind's unscoped theme is the system scheme (`uniwind/dist/module/core/config/config.common.js`), and nothing calls `Uniwind.setTheme` |
| DataTable select column: Material checkbox (Android), switch (iOS) fit the column and line up with the header | NOT VERIFIED |
| TalkBack reads "Select all rows, partially checked" on a partial selection | NOT VERIFIED |
| VoiceOver reads "Select all rows, Mixed" on a partial selection, and "Select <first cell>" with on/off on each row | NOT VERIFIED |
| Web: the selection column and the mixed state in headless Chromium (storybook vitest `play` checks) | verified, see `REVIEW.md` |
| Web: screen reader on the selection column | NOT VERIFIED |
