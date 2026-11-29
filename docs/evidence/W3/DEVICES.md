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
