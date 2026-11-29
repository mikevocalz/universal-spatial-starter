# Material Symbols in this module

The `res/drawable/atelier_symbol_*.xml` files are Material Symbols Outlined (weight 400, grade 0, 24 dp optical size) from [google/material-design-icons](https://github.com/google/material-design-icons) at commit `10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7`, Apache License 2.0 (`LICENSE-MATERIAL-SYMBOLS.txt`, copied from the same commit).

Each `atelier_symbol_<name>.xml` is `symbols/android/<name>/materialsymbolsoutlined/<name>_24px.xml`; each `atelier_symbol_<name>_filled.xml` is the `<name>_fill1_24px.xml` file beside it. Two edits were made to every file: the `android:tint="?attr/colorControlNormal"` attribute was removed, because Compose's `Icon` tints from `LocalContentColor`, and the `<vector>` start tag was closed again after that line was removed.

`android/src/main/java/dev/spatialstarter/ateliernavigation/MaterialSymbol.kt` maps the `md` names in `packages/app/navigation/nav-symbols.ts` to these files.
