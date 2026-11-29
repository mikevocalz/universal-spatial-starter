# Blockers, open questions and decisions

Items from the bundle-size work (BUNDLE-BASELINE.md) that a lane could not measure, confirm or fix. As of 2026-11-28 every entry is either resolved (listed at the end with where the answer lives), a dated decision with its reason, or owned by a lane that is working on it now. Decisions follow DECISIONS.md: BUILD, STRIKE or DEFER, and a DEFER names what would reopen it.

## Owned by other lanes

### Rive on the iOS simulator and in Android Orbit Lab

Owner: the Rive iOS and Android lane (running 2026-11-28). iOS: [#29](https://github.com/mikevocalz/universal-spatial-starter/pull/29) (merged 2026-11-28) found the cause, CocoaPods not compiling Nitro's generated `Hybrid<Name>Component.mm` files, and fixed the glob; its body says the fix is built and linked but not yet seen on screen, because the machine's simulator runtime went missing. Android Orbit Lab: no PR yet.

Both show up with Expo tree shaking off as well as on, so they are not D7 regressions, but they leave two gate steps without a positive result:

- iOS simulator release build: `UnimplementedView: native component 'rive.RiveView' is not registered`; the Hybrid "Signal studio" panel is blank. The same APK on the Android emulator draws the rings.
- Android emulator, Orbit Lab: `[OrbitLab] Rive panel failed: Cannot convert argument of type class java.util.LinkedHashMap`. I did not trace which argument the native side rejects.

### Android release build needs two resource checks skipped

Owner: the Viro lane for Android release resources and the iOS simulator slice (running 2026-11-28; no PR yet).

`./gradlew assembleMobileRelease` fails in `:react_viro:verifyMobileReleaseResources` and `:viro_renderer:verifyMobileReleaseResources` (`AAPT: error: resource attr/colorPrimary … not found`, and `dialogCornerRadius`, `colorAccent`, `buttonBarButtonStyle`). The Viro library modules' merged release resources reference AppCompat attributes without depending on AppCompat. Independent of tree shaking. The smoke-run APK was built with `-x` on both tasks (log: `/Volumes/QNX/work/artifacts/uss-perf/lane-expo/gradle-mobileRelease-attempt1.log`). EAS release builds will hit the same failure until the vendored Viro package declares the dependency.

### Expo tree shaking drops side-effecting `export const` initialisers

Upstream report: [expo/expo#54464](https://github.com/expo/expo/issues/54464) (open), which replaces the closed #54461. The workaround in `apps/mobile/metro.config.js` (culori resolved to its CommonJS build on native) stays until Expo fixes it.

`removeUnusedExports` in `@expo/metro-config` 58.0.24 (`build/serializer/treeShakeSerializerPlugin.js`, lines 487-497) deletes an unused `export const x = f()` without checking whether `f()` has side effects, and does so even in a file the package lists under `sideEffects`. culori's colour-space registration (`export const rgb = useMode(modeRgb)`) was lost this way, which broke every Uniwind `colour/NN` opacity class on native. The D7 branch works around it for culori only, by resolving culori to its CommonJS build. Any other dependency that registers something in an unused export initialiser would break the same way; the smoke run showed no other case, but it covers five routes on two simulators, not every screen. Worth reporting upstream to Expo with the culori example.

Reported upstream on 2026-11-28 as [expo/expo#54461](https://github.com/expo/expo/issues/54461), with a two-file repro in the culori shape (`export const alpha = register('REPRO_MODE_ALPHA')`, only `count()` imported). Checked here before filing, by adding the two files to `apps/mobile` for one `expo export --platform ios --no-bytecode` each way: with the flags on the bundle has no `REPRO_MODE_ALPHA` and `count` reads an empty registry; with them off the literal is there once. Expo's bot closed #54461 on 2026-11-28 with the label "incomplete issue: missing or invalid repro", because it had no repro repo. Refiled the same day as [expo/expo#54464](https://github.com/expo/expo/issues/54464), linking the public repo [mikevocalz/expo-tree-shaking-side-effect-repro](https://github.com/mikevocalz/expo-tree-shaking-side-effect-repro): a blank SDK 58 TypeScript app with a local package whose `register.js` is listed in `sideEffects` and has `export const registered = register('REPRO_REGISTER_X')`. In that repo, `expo export -p ios --no-bytecode` gives 0 matches for `REPRO_REGISTER_X` with the flags on and 1 with them off; #54461 has a comment pointing to the new issue. Decision (2026-11-28): DEFER removing the culori workaround until a fixed `@expo/metro-config` is installed; then delete the `culori` branch of `resolveRequest` and re-run the D7 smoke steps for the opacity classes.

## Decisions

### Storybook probe result says nothing about shaking

Stories import components by relative path (`./Button`), so the package barrels and the probe exports are not on Storybook's module graph. "Absent" there is expected regardless of how Vite shakes. Testing it would need a story that imports through `@acme/ui`, which is an import change.

Decision (2026-11-28): STRIKE the Storybook probe check. Storybook is a component catalogue, not a shipped target, and making its result meaningful means adding a story that imports through `@acme/ui`, a story that exists only to test the bundler. The CI job still searches the web client and both native bundles, which are the targets users get, and it still records Storybook's size against its budget. Reopen if Storybook becomes something that ships.

### `@acme/assets` probe is unreachable

No file imports the `@acme/assets` root entry; every consumer uses `@acme/assets/rive`. The probe sits behind the root entry, so it is absent from every bundle for that reason alone. Options: move or add a probe behind `./rive` (would change `rive/index.ts`, a public entry), or leave it as a guard for the day something imports the root. Also, `@acme/assets` has no `react-native` dependency, so its probe has no `Platform.OS` branches; adding the dependency is a `package.json` change.

Decision (2026-11-28): DEFER, and keep the probe where it is as a guard on the root entry. Moving it behind `./rive` changes a public entry for no bundle gain, and adding `react-native` to `@acme/assets` only to give the probe platform branches adds a dependency the package does not otherwise need. The live proof of unused-export removal and platform shaking comes from the `@acme/camera`, `@acme/spatial` and `@acme/ui` probes (and from the throwaway PRs linked in BUNDLE-BASELINE.md, "CI guard"). Reopen when something imports the `@acme/assets` root.

### `@acme/theme` probe has no platform branches

The `@acme/theme` root entry is imported in Node by `apps/mobile/app.config.ts` (`palette`) and by the `node --test` suites in `packages/theme` and `packages/ui`. A top-level `import { Platform } from 'react-native'` there would load `react-native` in Node, which does not run outside Metro. The theme probe therefore has only its default literal. The iOS/Android proof comes from the other four packages.

Decision (2026-11-28): STRIKE platform branches for this probe. They would make `app.config.ts` and the Node test suites load `react-native`, which breaks them. The default literal still proves unused-export removal for `@acme/theme`.

### `@acme/app` probe is unreachable after D4

Since the route files import `@acme/app/screens/*` and `@acme/app/providers/safe-area`, nothing imports the `@acme/app` root entry, which is where `treeshakeProbeApp` is exported. Its literal is absent from every bundle for that reason, not because unused exports were removed. The probe still guards the root: any future import of `@acme/app` brings it back on native until tree shaking (D7) is on. To keep a live test of `@acme/app`, a probe would have to sit behind a subpath that something imports, which means changing a screen module; this lane did not do that.

Decision (2026-11-28): DEFER, and keep the probe on the root entry as a guard. Putting a probe behind a screen subpath means editing a screen module for the sake of a test. The guard still fails CI if a route goes back to importing the root and unused exports stop being removed. Reopen if `@acme/app` gains a subpath that routes import and that has no probe coverage from another package.

### source-map-explorer coverage on Metro bundles

source-map-explorer could not attribute 520,553 iOS bytes and 602,311 Android bytes (about 5% of each minified bundle), plus about 251,000 bytes per platform with no source. Callstack's `bundle-analyze-js.md` notes this tool loses detail on Metro maps and suggests Expo Atlas as more accurate. I did not run Atlas (`EXPO_ATLAS=1 npx expo export`); per-module figures should be read as close, not exact, until it is.

Decision (2026-11-28): DEFER Expo Atlas. No gate reads a per-module figure: the budgets in `budgets.json` are whole-file Hermes `.hbc` bytes, and the probe and platform checks search the bundle text. The source-map-explorer lists stay as a guide to where bytes are, marked "close, not exact". Reopen when a change is being chosen on a per-module number; run `EXPO_ATLAS=1 npx expo export` for that decision.

### Not measured in the baseline lane

- Release-build smoke runs: done later, by the D7 lane on the iOS simulator and the Android emulator (EXPO-TREE-SHAKING.md, "Smoke run"). Resolved.
- App binary size (IPA, APK, AAB). Decision (2026-11-28): DEFER. This work budgets JS and bytecode, which is what tree shaking changes; binary size also depends on native modules and assets, and a budget for it needs signed release builds in CI, which CI does not make. Reopen when CI builds release binaries.
- Web route sizes for late-loaded chunks. Decision (2026-11-28): DEFER. The budget is first-load JS per route, and no route has a lazy boundary (DECISIONS.md, D15). Reopen with D15.

### `prefer-source-imports` reads platform anchors as barrels

`eslint-plugin-no-barrel-files` 2.3.0 treats a resolution anchor such as `packages/ui/icons.tsx` (`export * from './icons.web'`) as a barrel, and its fix rewrites `import { Bell } from './icons'` to `'./icons.web'`. Metro would then bundle the web fork on native. `packages/config/eslint/barrels.mjs` exempts every anchor it finds in the package being linted (a file with a `.native`/`.web`/`.ios`/`.android` sibling), by the anchor's file name at any `./` or `../` depth. Two limits remain: an import of an anchor in another package through a relative path would not be exempt (none exist; packages import each other by name), and a real barrel with the same file name as an anchor in the same package would be skipped. Do not run `eslint --fix` on these rules without reading the diff.

Decision (2026-11-28): BUILD, done. The exemption in `packages/config/eslint/barrels.mjs` is the fix. The two limits stay as described: no cross-package relative import of an anchor exists, and no barrel shares a file name with an anchor in its package. Reopen if either appears.

### Barrel debt listed in `packages/ui/eslint.config.mjs`

At the time the rules were added, `packages/ui` had 21 barrel files that are not public entries, and 164 imports through barrels (110 through `./district`, 23 through `./primitives`, the rest through `tones`, `district-tones`, `TextField`, `cards/slider-items`, `progress`, `adaptive-panes`, `CardSlider.shared`). Rewriting them is D2, owned by the library-packaging lane, so they are listed in the config as `grandfatheredBarrels` and `grandfatheredImports`. A new barrel, or a new import through any other barrel, fails lint. When D2 lands, its PR should delete the entries it makes unnecessary; lint will not flag a stale entry by itself. D2 (Phase 1b) removed the `district`, `district/index.ts`, `primitives` and `cards/slider-items` import exceptions; lint passes without them. The barrel files themselves stay listed because they still exist as public or test surfaces, and the `tones`, `progress`, `adaptive-panes`, `TextField`, `CardSlider.shared` and `district-tones` imports are outside D2.

Decision (2026-11-28): DEFER the remaining entries. They are public or test surfaces (D3 keeps public exports unchanged) or imports outside D2, and each one is listed in the config, so a new barrel or a new import through an unlisted barrel fails lint. Reopen with any change to `packages/ui`'s public exports.

### The barrel plugin does not check `export ... from` in importers

`prefer-source-imports` checks `import` declarations only. An Expo Router route written as `export { GameScreen as default } from '@acme/app'` goes through the barrel without a report from the plugin. For `@acme/app`, both apps add the root to `no-restricted-imports` (which does check re-exports), so that form fails. Barrels of other workspace packages (`@acme/ui`, `@acme/theme`, `@acme/spatial`, `@acme/camera`) are public entries without a subpath for every export (D3), so app code may import their roots and neither rule flags it.

Decision (2026-11-28): DEFER. `@acme/app`'s root is covered by `no-restricted-imports` in both apps, and the other packages' roots are allowed entries (D3). Reopen if a route re-exports from another package's root and that root grows a module the route should not load.

### Android `.hbc` drop in Phase 1b is larger than its JS drop

Removing three internal barrel modules from `packages/ui` cut Android minified JS by 2,964 bytes and Android Hermes bytecode by 93,192 bytes; on iOS the same change cut 2,964 and 2,112. Both Android files reproduce byte for byte. `hermesc -dump-bytecode` reports 54,230 functions before and 54,199 after, with 48,656 strings both times, so the function and string counts do not explain the size. Settling it needs a per-section size breakdown of the two `.hbc` files (function bodies, debug info, string storage); the files are in `/Volumes/QNX/work/artifacts/uss-perf/lane-pkg/main-62dcfc7/` and `.../pr2b-leaf-imports/`. Until then, treat the Android figure as measured but not attributed, and compare later Android `.hbc` budgets against the post-1b number.

Decision (2026-11-28): DEFER attribution. Budgets compare against the post-D7 numbers (5,278,980 Android bytes at `5faf3db`), not against Phase 1b, so the unexplained 1b figure does not feed any check. Reopen if an Android `.hbc` change again differs from its JS change by more than the iOS one does.

### No route has a Reanimated pan or layout animation

D7's smoke gate asks for a gesture-driven animation and a layout animation. On native, the only Gesture Handler user is `packages/ui/adaptive-panes/PaneDivider.native.tsx`, which no route renders, and no route uses Reanimated `entering`/`exiting`/`layout`. The smoke run used scroll, the segmented control and the Game tap-to-catch for the gesture step and the kinetrell `MotionView` reveal for the layout step. If the owner wants the worklet path itself exercised, a route has to mount one.

Decision (2026-11-28): STRIKE a test route. Mounting a component only to exercise the worklet path would ship UI with no product reason. Worklets in kept modules are covered another way: `bundle-report.py` counts `__workletHash` markers per native bundle (898 iOS and 899 Android with the flags on, EXPO-TREE-SHAKING.md, "Protected modules"), so a run of it shows a worklet the shaker dropped. CI does not run that script. Reopen when a route uses a pan gesture or a layout animation; smoke that route then.

## Resolved

- **Storybook has no treemap**: the `bundle-size` artifact has `treemaps/storybook.html` since #26.
- **Which Babel caller flags Turbopack passes**: `supportsStaticESM: true`. The Turbopack binary (`@next/swc-darwin-arm64` 16.4.6) names `next/dist/build/babel/loader` as its Babel loader, and that loader's caller in `next/dist/build/babel/loader/get-config.js` (line 300, `name: 'next-babel-turbo-loader'`) sets `supportsStaticESM: true` and `supportsDynamicImport: true`. So `next/babel`'s `modules: 'auto'` keeps ESM, which matches the probe result.
- **Meaning of the `·` marker before `optimizePackageImports`**: `next/dist/server/lib/app-info-log.js` (line 116) prints `✓` or `⨯` for a boolean experiment and `·` for any other value. `optimizePackageImports` is an array, so it gets `·`. It says nothing about merging with Next's built-in list.
- **The app did not start with two copies of `@reactvision/react-viro`**: fixed by #18 (one `react-native-web` for every importer). The same change also removed a duplicate `react-native-web` from the `/hybrid` and `/native` web routes (BUNDLE-BASELINE.md, "After #16").
