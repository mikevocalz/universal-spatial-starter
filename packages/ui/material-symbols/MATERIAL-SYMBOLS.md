# Material Symbols in the kit

`check.xml` is Material Symbols Outlined (weight 400, grade 0, 24 dp optical size) from [google/material-design-icons](https://github.com/google/material-design-icons) at commit `10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7` (`symbols/android/check/materialsymbolsoutlined/check_24px.xml`), Apache License 2.0 (`LICENSE-MATERIAL-SYMBOLS.txt`, copied from the same commit, as in `apps/mobile/modules/atelier-navigation`).

One edit was made: the `android:tint="?attr/colorControlNormal"` attribute was removed, because Compose's `Icon` tints from `LocalContentColor`, and the `<vector>` start tag was closed again after that line.

The Android `Switch` (`packages/ui/Switch.android.tsx`) draws it in the thumb of a checked switch, the "with icon" switch in the [Material 3 spec](https://m3.material.io/components/switch/specs).
