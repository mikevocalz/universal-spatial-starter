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
