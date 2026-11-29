# Blockers and open questions

Items from the bundle baseline (BUNDLE-BASELINE.md) that I could not measure or confirm. Each says what is missing and what would settle it.

## Storybook has no treemap

`apps/storybook` builds with Vite 8.4.0 and the build writes no source maps and no stats file. A treemap needs either source maps (`build.sourcemap`) or a visualizer plugin in `.storybook/main.ts`, and both are config changes this lane may not make. Sizes and probe results for Storybook are recorded; the top-20 lists are not. Storybook is a component catalogue, not a shipped app target, so the owner may decide it needs no budget at all.

## Storybook probe result says nothing about shaking

Stories import components by relative path (`./Button`), so the package barrels and the probe exports are not on Storybook's module graph. "Absent" there is expected regardless of how Vite shakes. Testing it would need a story that imports through `@acme/ui`, which is an import change.

## `@acme/assets` probe is unreachable

No file imports the `@acme/assets` root entry; every consumer uses `@acme/assets/rive`. The probe sits behind the root entry, so it is absent from every bundle for that reason alone. Options: move or add a probe behind `./rive` (would change `rive/index.ts`, a public entry), or leave it as a guard for the day something imports the root. Also, `@acme/assets` has no `react-native` dependency, so its probe has no `Platform.OS` branches; adding the dependency is a `package.json` change.

## `@acme/theme` probe has no platform branches

The `@acme/theme` root entry is imported in Node by `apps/mobile/app.config.ts` (`palette`) and by the `node --test` suites in `packages/theme` and `packages/ui`. A top-level `import { Platform } from 'react-native'` there would load `react-native` in Node, which does not run outside Metro. The theme probe therefore has only its default literal. The iOS/Android proof comes from the other four packages.

## Which Babel caller flags Turbopack passes

`apps/web` has a `babel.config.js`, and the build log shows Turbopack using it (`Using external babel configuration`). `next/babel` sets preset-env `modules: 'auto'`, which keeps ESM only when the caller reports `supportsStaticESM`. I did not confirm what Turbopack 16.4.6 reports. The probe result (no probe module in the web module graph) shows the outcome is fine today, but if a later phase changes the web Babel config, check this first.

## Meaning of the `·` marker before `optimizePackageImports`

The `next build` banner prints `✓ inlineCss`, `✓ turbopackRustReactCompiler` and `· optimizePackageImports`. The different marker is unexplained; I did not find it in the installed docs. It may mark a key whose value is merged with Next's built-in list rather than set outright. Worth checking in `next/dist` before Phase 3 decides anything about that key.

## source-map-explorer coverage on Metro bundles

source-map-explorer could not attribute 520,553 iOS bytes and 602,311 Android bytes (about 5% of each minified bundle), plus about 251,000 bytes per platform with no source. Callstack's `bundle-analyze-js.md` notes this tool loses detail on Metro maps and suggests Expo Atlas as more accurate. I did not run Atlas (`EXPO_ATLAS=1 npx expo export`); per-module figures should be read as close, not exact, until it is.

## Not measured in this lane

- Release-build smoke runs on devices or simulators. This lane ran `expo export` only; no native app was built or launched.
- App binary size (IPA/APK/AAB). Out of scope for the JS baseline; `bundle-analyze-app.md` covers it later.
- Web route sizes for dynamic or late-loaded chunks. The per-route table counts first-load chunks from `route-bundle-stats.json` only.

## `@acme/app` probe is unreachable after D4

Since the route files import `@acme/app/screens/*` and `@acme/app/providers/safe-area`, nothing imports the `@acme/app` root entry, which is where `treeshakeProbeApp` is exported. Its literal is absent from every bundle for that reason, not because unused exports were removed. The probe still guards the root: any future import of `@acme/app` brings it back on native until tree shaking (D7) is on. To keep a live test of `@acme/app`, a probe would have to sit behind a subpath that something imports, which means changing a screen module; this lane did not do that.

## `prefer-source-imports` reads platform anchors as barrels

`eslint-plugin-no-barrel-files` 2.3.0 treats a resolution anchor such as `packages/ui/icons.tsx` (`export * from './icons.web'`) as a barrel, and its fix rewrites `import { Bell } from './icons'` to `'./icons.web'`. Metro would then bundle the web fork on native. `packages/config/eslint/barrels.mjs` exempts every anchor it finds in the package being linted (a file with a `.native`/`.web`/`.ios`/`.android` sibling), by the anchor's file name at any `./` or `../` depth. Two limits remain: an import of an anchor in another package through a relative path would not be exempt (none exist; packages import each other by name), and a real barrel with the same file name as an anchor in the same package would be skipped. Do not run `eslint --fix` on these rules without reading the diff.

## Barrel debt listed in `packages/ui/eslint.config.mjs`

At the time the rules were added, `packages/ui` had 21 barrel files that are not public entries, and 164 imports through barrels (110 through `./district`, 23 through `./primitives`, the rest through `tones`, `district-tones`, `TextField`, `cards/slider-items`, `progress`, `adaptive-panes`, `CardSlider.shared`). Rewriting them is D2, owned by the library-packaging lane, so they are listed in the config as `grandfatheredBarrels` and `grandfatheredImports`. A new barrel, or a new import through any other barrel, fails lint. When D2 lands, its PR should delete the entries it makes unnecessary; lint will not flag a stale entry by itself. D2 (Phase 1b) removed the `district`, `district/index.ts`, `primitives` and `cards/slider-items` import exceptions; lint passes without them. The barrel files themselves stay listed because they still exist as public or test surfaces, and the `tones`, `progress`, `adaptive-panes`, `TextField`, `CardSlider.shared` and `district-tones` imports are outside D2.

## The barrel plugin does not check `export ... from` in importers

`prefer-source-imports` checks `import` declarations only. An Expo Router route written as `export { GameScreen as default } from '@acme/app'` goes through the barrel without a report from the plugin. For `@acme/app`, both apps add the root to `no-restricted-imports` (which does check re-exports), so that form fails. Barrels of other workspace packages (`@acme/ui`, `@acme/theme`, `@acme/spatial`, `@acme/camera`) are public entries without a subpath for every export (D3), so app code may import their roots and neither rule flags it.
## Android `.hbc` drop in Phase 1b is larger than its JS drop

Removing three internal barrel modules from `packages/ui` cut Android minified JS by 2,964 bytes and Android Hermes bytecode by 93,192 bytes; on iOS the same change cut 2,964 and 2,112. Both Android files reproduce byte for byte. `hermesc -dump-bytecode` reports 54,230 functions before and 54,199 after, with 48,656 strings both times, so the function and string counts do not explain the size. Settling it needs a per-section size breakdown of the two `.hbc` files (function bodies, debug info, string storage); the files are in `/Volumes/QNX/work/artifacts/uss-perf/lane-pkg/main-62dcfc7/` and `.../pr2b-leaf-imports/`. Until then, treat the Android figure as measured but not attributed, and compare later Android `.hbc` budgets against the post-1b number.

## Fixed by #18: the app did not start with two copies of `@reactvision/react-viro`

#18 overrides `react-native-web` to the catalog version for every importer, so pnpm keeps one `react-viro` variant (`pnpm why -r @reactvision/react-viro`: "Found 1 version") and release builds start. The resolver pin described below was never committed. Original notes:

On `main`, release builds stop on the splash screen with `Invariant Violation: Tried to register two views with the same name VRTAmbientLight`. It happens with Expo tree shaking off and on (iOS simulator logs in `/Volumes/QNX/work/artifacts/uss-perf/lane-expo/smoke/ios/attempt1-flags-on-log.txt` and `control-flags-off-log.txt`). pnpm installs two peer variants of the vendored tarball: `apps/mobile` resolves `…react-viro…_0f82982389aac85849f47258a9a1c992` and `packages/spatial` resolves `…_b59a78093572d93866835d9031ce0644` (the lockfile's variants differ in their `react-native-web` peer, 0.21.4 and 0.21.3). `apps/mobile/index.js` loads one copy through `OrbitImmersiveRoot`, the screens load the other through `@acme/spatial`, and each copy calls `requireNativeComponent('VRTAmbientLight')` at module scope. Both bundles carry `"VRTAmbientLight"` twice.

Tested fix, not committed (it is a separate change from D7): in `apps/mobile/metro.config.js`, resolve `@reactvision/react-viro` and its subpaths as if imported from `apps/mobile/index.js`. With it the app starts and the smoke steps pass (EXPO-TREE-SHAKING.md, "Smoke run"). The cleaner fix is in the lockfile: make `packages/spatial` resolve the same `react-native-web` peer as `apps/mobile` so pnpm keeps one variant. Either one needs its own PR; D7 can merge after it.

## Expo tree shaking drops side-effecting `export const` initialisers

`removeUnusedExports` in `@expo/metro-config` 58.0.24 (`build/serializer/treeShakeSerializerPlugin.js`, lines 487-497) deletes an unused `export const x = f()` without checking whether `f()` has side effects, and does so even in a file the package lists under `sideEffects`. culori's colour-space registration (`export const rgb = useMode(modeRgb)`) was lost this way, which broke every Uniwind `colour/NN` opacity class on native. The D7 branch works around it for culori only, by resolving culori to its CommonJS build. Any other dependency that registers something in an unused export initialiser would break the same way; the smoke run showed no other case, but it covers five routes on two simulators, not every screen. Worth reporting upstream to Expo with the culori example.

## Fixed by Viro 3.3.0-moyo.2: Android release build needed two resource checks skipped

Viro 3.3.0-moyo.2 declares `androidx.appcompat:appcompat` in its `react_viro` and `viro_renderer` wrapper modules (mikevocalz/viro#89), so `./gradlew assembleMobileRelease`, `assembleQuestRelease` and `assemblePicoRelease` pass with no `-x`. Original notes:

`./gradlew assembleMobileRelease` fails in `:react_viro:verifyMobileReleaseResources` and `:viro_renderer:verifyMobileReleaseResources` (`AAPT: error: resource attr/colorPrimary … not found`, and `dialogCornerRadius`, `colorAccent`, `buttonBarButtonStyle`). The Viro library modules' merged release resources reference AppCompat attributes without depending on AppCompat. Independent of tree shaking. The smoke-run APK was built with `-x` on both tasks (log: `/Volumes/QNX/work/artifacts/uss-perf/lane-expo/gradle-mobileRelease-attempt1.log`). EAS release builds will hit the same failure until the vendored Viro package declares the dependency.

## Rive on the iOS simulator and in Android Orbit Lab

Both show up with Expo tree shaking off as well as on, so they are not D7 regressions, but they leave two gate steps without a positive result:

- iOS simulator release build: `UnimplementedView: native component 'rive.RiveView' is not registered`; the Hybrid "Signal studio" panel is blank. The same APK on the Android emulator draws the rings.
- Android emulator, Orbit Lab: `[OrbitLab] Rive panel failed: Cannot convert argument of type class java.util.LinkedHashMap`. I did not trace which argument the native side rejects.

## No route has a Reanimated pan or layout animation

D7's smoke gate asks for a gesture-driven animation and a layout animation. On native, the only Gesture Handler user is `packages/ui/adaptive-panes/PaneDivider.native.tsx`, which no route renders, and no route uses Reanimated `entering`/`exiting`/`layout`. The smoke run used scroll, the segmented control and the Game tap-to-catch for the gesture step and the kinetrell `MotionView` reveal for the layout step. If the owner wants the worklet path itself exercised, a route has to mount one.
