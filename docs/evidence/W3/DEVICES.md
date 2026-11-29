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

## W3c (web native controls)

No device, simulator or emulator was run. W3c changes web files; the native bundles change only in that `TabBar` resolves to a stub (checked in the `expo export` output, `PERF.md`) and the progress drawings render their root through `progress/progress-root.tsx`, which spreads the same `progressA11y` props as before.

| Check | Status |
| --- | --- |
| Web controls in headless Chromium (storybook vitest `play` checks) | verified, see `REVIEW.md` for scope |
| VoiceOver or NVDA on the web Dialog, Select, progress and drawer | NOT VERIFIED |
| Firefox, Safari | NOT VERIFIED |
| Customizable select picker drawn as the kit panel | NOT VERIFIED on screen; the rules are in the built CSS behind `@supports (appearance:base-select)` |
| Native progress accessibility unchanged on device | NOT VERIFIED on device |
