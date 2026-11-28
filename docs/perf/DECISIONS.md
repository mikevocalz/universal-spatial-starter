# Tree-shaking decisions

Recorded 2026-11-28 for the tree-shaking and bundle-size work (`docs/perf/BUNDLE-BASELINE.md`). The owner's standing rule is "decide, don't ask", so these dispositions were made with the product-decisions skill (BUILD / STRIKE / DEFER) and replace the brief's stop-and-ask points. Every BUILD is still gated on a measured gain against the baseline: a BUILD that measures zero gain is reverted and recorded, unless its PR states another reason to keep it.

The public import shape (D3, D4) is written up as `docs/adr/0002-ui-package-import-shape.md`.

| # | Item | Disposition | Condition / reason |
|---|------|-------------|--------------------|
| D1 | `sideEffects`: theme `["*.css"]`, spatial `["./rive/RivePanel.web.tsx"]`, camera `false`, assets `false`, app `false`; ui unchanged | BUILD | package.json fields only; no exports change; the audit found no other top-level effects. |
| D2 | Inside packages/ui, replace ~100 imports of `./district`, `./primitives`, `./html`, `./slider-items` with direct leaf imports | BUILD | Internal only, no public API change. Phase 1 rule. |
| D3 | Public `exports` maps: no keys removed or renamed | DEFER (no change) | Existing subpaths stay. Any removal would be breaking. |
| D4 | `@acme/app` additive subpaths for screens (e.g. `./screens/*`), so route files stop importing the 230-module barrel; root `.` export kept | BUILD | Additive, so not breaking. Kept only if a route's client JS or Hermes bytes measurably fall. ADR required. |
| D5 | `icons.native.tsx`: per-icon imports from lucide-react-native plus `/*#__PURE__*/` on the module-scope `css()` calls | BUILD | Only if lucide-react-native ships per-icon module paths in the installed version (verify in node_modules, never guess). Otherwise DEFER, naming the missing path. |
| D6 | `/*#__PURE__*/` on module-scope `tv()` / `css()` calls in ui components | BUILD | No behaviour change; it lets minifiers drop unused components. |
| D7 | Expo `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1` + `EXPO_UNSTABLE_TREE_SHAKING=1` (and `experimentalImportSupport` if SDK 58 does not default it) | BUILD on its own PR, merge gated | Merge only if (a) Hermes bytes fall, (b) probe literals are absent, and (c) a release build smoke run on the iOS simulator and Android emulator (app start, a gesture animation, a layout animation, the Rive route, and a late-loaded route) passes. Otherwise DEFER with the numbers and the failure. |
| D8 | `experimental.optimizePackageImports` (already present) | Keep as is | It predates this work. Add `@acme/camera` only if measured; never add packages Next already optimises. |
| D9 | `@acme/spatial` and `@acme/theme` missing from `transpilePackages` | BUILD if measured | Add them only if it changes ESM resolution or size. Otherwise record that there is no effect. |
| D10 | Add `eslint-plugin-no-barrel-files` (dev dependency) to app code; exempt the published package entry files | BUILD | Required by the spec, Phase 2. Dev-only dependency. |
| D11 | Phase 5: remove unused dependencies | BUILD | Only deps with zero importers, proven by grep and a build. |
| D11b | Phase 5: replace an in-use dependency | DEFER | Each one gets a table row: size, alternative, reason. No swap this round. |
| D12 | Moving initialisers (`setThemePreference` at `_layout.tsx:15`, `RuntimeLoader.setWasmUrl`, `registerImmersiveScene`) | STRIKE | Changes startup order for no size gain; these are protected modules. |
| D13 | Production deploy | STRIKE | Not part of this work. |
| D14 | Payload items in "must not be shaken away" | STRIKE (not applicable) | Payload is not installed (checked package.json, the lockfile and node_modules). |
| D15 | Lazy boundaries / dynamic import on Next routes, and the design sequence | DEFER until the baseline shows a heavy client-only module on a first-paint route | No lazy boundary means no new loading state, so the design rows are recorded as not applicable. |
