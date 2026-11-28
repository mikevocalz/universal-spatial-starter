# Expo tree shaking (D7)

Phase 3, native. Turns on `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH` and `EXPO_UNSTABLE_TREE_SHAKING` for every production bundle of `apps/mobile`, and works around the one runtime regression the smoke run found. Status: all three D7 gates pass on `main` at `70bb580` (after #18, which left one copy of `@reactvision/react-viro`); see [Sizes](#sizes) and [Smoke run](#smoke-run).

- Date: 2026-11-28
- Base for the merge gate: `main` at `70bb580` (#9 to #14, #16, #17 and #18), merged into this branch. The size table and the smoke run below were redone on that merge; both columns differ only by the change in this branch.
- The first measurement, on `main` at `34030ce`, is kept under [Earlier measurement](#earlier-measurement-34030ce) for comparison. The top-20, probe-literal, protected-module and worklet sections below come from that run and were not repeated.
- Expo CLI `@expo/cli` 58.1.22, `@expo/metro-config` 58.0.24, Metro 0.87.1, `hermes-compiler` 260318099.0.5.
- Large outputs (bundles, maps, treemaps, logs, screenshots, videos): `/Volumes/QNX/work/artifacts/uss-perf/lane-viro-dedupe/` for the `70bb580` run, `/Volumes/QNX/work/artifacts/uss-perf/lane-expo/` for the `34030ce` run.

## What the flags do in the installed version

Checked in the installed source and in the Expo guide (https://docs.expo.dev/guides/tree-shaking/, read 2026-11-28).

- `@expo/cli/build/src/utils/env.js` lines 213-218: both variables are read with `boolish`, default `false`. `getenv`'s `boolish` accepts `1`/`0` and `true`/`false`.
- `@expo/cli/build/src/start/server/middleware/metroOptions.js` lines 95-101: `optimize` is on only when `mode === 'production'`, the environment is not `node`, and `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH` is set; `usedExports` is `optimize && EXPO_UNSTABLE_TREE_SHAKING`. Dev servers are unaffected.
- `@expo/cli/build/src/start/server/metro/instantiateMetro.js` line 295: tree shaking without graph optimisation is a hard error, so both must be set together.
- `experimentalImportSupport` is already `true` in `@expo/metro-config` 58 (BUNDLE-BASELINE.md, "Babel and Metro settings"), matching the guide's note that SDK 54 and later enable it by default. Nothing to add. No `@babel/plugin-transform-modules-commonjs` anywhere.

The guide's wording: "Toggle on the environment variable `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1` to keep modules around until the entire graph is created" and "Toggle on the environment variable `EXPO_UNSTABLE_TREE_SHAKING=1` to enable the feature", each with "This will only be used in production mode." It calls the feature "very experimental because it changes the fundamental structure of how Metro bundles code."

Callstack's `bundle-tree-shaking.md` (callstack-react-native-best-practices skill) gives the same pair for Expo SDK 52 and later:

> ```bash
> # .env (Expo SDK 52+)
> EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1
> EXPO_UNSTABLE_TREE_SHAKING=1
> ```
> **Note**: Only applies in production builds.

## Where the flags are set

Both the Expo guide and Callstack put the flags in `.env`. This repo ignores `.env` and `.env.*` (root `.gitignore`) and CI fails on any committed `.env` file, so they are set in three committed places instead:

| File | Covers |
| --- | --- |
| `apps/mobile/metro.config.js` (`process.env.X ??= "1"`) | Every bundle Expo CLI makes from this app: `expo export`, the `expo export:embed` call in the Xcode "Bundle React Native code and images" phase and in Gradle's `createBundle*JsAndAssets`, and EAS. Expo CLI loads this file before it reads the variables (`loadMetroConfigAsync` in `instantiateMetro.js`; `exportEmbedAsync.js` lines 410-426). An explicit `0` in the shell still turns them off. |
| `apps/mobile/eas.json` `build.base.env` | EAS builds, explicitly. |
| `.github/workflows/ci.yml` job `env` | Any production bundle CI makes. CI does not bundle the native app today, so this has no effect yet. |

Proof that the metro.config.js default reaches real release builds: the Xcode Release build and the Gradle `assembleMobileRelease` build in this lane ran with both variables unset in the shell, and both logs print `Experimental tree shaking is enabled.`; the embedded bundles have no probe literals.

## Sizes

`expo export --source-maps` (Hermes) and `--no-bytecode` (minified JS), `--clear`, one run per cell. "Without" sets both variables to `0`; "with" leaves the shell unset so the committed config applies. Gzip is `gzip -9`.

| Platform | Metric | Without | With | Change |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 9,679,804 | 5,100,540 | -4,579,264 (-47.3%) |
| iOS | `.hbc` gzip | 3,944,681 | 1,984,650 | -49.7% |
| iOS | Minified JS bytes | 7,950,951 | 4,174,021 | -3,776,930 (-47.5%) |
| iOS | Minified JS gzip | 1,889,007 | 957,069 | -49.3% |
| Android | Hermes `.hbc` bytes | 9,804,448 | 5,278,648 | -4,525,800 (-46.2%) |
| Android | `.hbc` gzip | 4,028,487 | 2,079,525 | -48.4% |
| Android | Minified JS bytes | 8,054,900 | 4,326,753 | -3,728,147 (-46.3%) |
| Android | Minified JS gzip | 1,930,804 | 1,004,849 | -48.0% |

Probe literals (`grep -ao 'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]\{4\}'`): without the flags, iOS has `CAMERA_IOS`, `SPATIAL_IOS`, `THEME`, `UI_IOS` and Android has `CAMERA_ANDROID`, `SPATIAL_ANDROID`, `THEME`, `UI_ANDROID`; with them, none on either platform, in `.hbc` and in JS. Each bundle's source map names one `@reactvision/react-viro` install, and each JS bundle has `"VRTAmbientLight"` once. The Android release APK from Gradle embeds a 5,278,648-byte bundle, the same size as the export above, with no probe literals.

### Earlier measurement (`34030ce`)

| Platform | Metric | Without | With | Change |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 10,136,420 | 5,539,168 | -4,597,252 (-45.4%) |
| iOS | Minified JS bytes | 8,557,866 | 4,756,821 | -3,801,045 (-44.4%) |
| iOS | Modules in source map | 3,889 | 2,499 | -1,390 |
| Android | Hermes `.hbc` bytes | 10,258,084 | 5,717,328 | -4,540,756 (-44.3%) |
| Android | Minified JS bytes | 8,663,386 | 4,911,738 | -3,751,648 (-43.3%) |
| Android | Modules in source map | 3,898 | 2,568 | -1,330 |

Against the Step 1 baseline (iOS 12,034,824, Android 12,151,064 `.hbc` bytes), the with-flags bundles are 54.0% and 52.9% smaller; that figure also includes #10-#13.

The same pair measured on the previous `main` (`93912cb`, before the rebase, without the culori change) gave iOS 12,034,824 → 7,366,920 and Android 12,151,064 → 7,564,752 `.hbc` bytes. The "without" iOS number matched the baseline byte for byte, so the export is reproducible.

Embedded release bundles (what ships in the app), built with `expo export:embed` plus `hermesc -O` as the Xcode script runs it, on the previous `main` with the Viro dedupe described under BLOCKERS.md applied locally: iOS 14,606,400 → 8,694,116 bytes, Android 14,728,953 → 8,915,041 bytes.

### Top 20 dependencies, minified bytes (source-map-explorer 2.5.3)

| # | iOS without | Bytes | iOS with | Bytes |
| ---: | --- | ---: | --- | ---: |
| 1 | three | 1,295,172 | @reactvision/react-viro | 1,106,735 |
| 2 | @reactvision/react-viro | 1,142,454 | react-native-reanimated | 643,421 |
| 3 | react-native-reanimated | 630,054 | react-native | 589,898 |
| 4 | react-native | 608,245 | expo-router | 486,006 |
| 5 | expo-router | 486,006 | apps/mobile | 247,168 |
| 6 | typegpu | 464,573 | react-native-svg | 121,998 |
| 7 | packages/ui | 381,803 | react-native-worklets | 95,458 |
| 8 | apps/mobile | 247,168 | expo | 90,939 |
| 9 | react-native-skia | 243,115 | tailwind-variants | 87,454 |
| 10 | @tanstack/table-core | 207,379 | react-native-gesture-handler | 87,307 |
| 11 | react-native-gesture-handler | 173,161 | react-native-screens | 67,469 |
| 12 | @legendapp/list | 150,787 | packages/ui | 62,474 |
| 13 | react-reconciler | 116,467 | culori | 62,184 |
| 14 | @expo/ui | 114,911 | react-native-pulsar | 57,807 |
| 15 | react-native-svg | 109,886 | @react-native/virtualized-lists | 49,903 |
| 16 | react-native-worklets | 97,401 | lucide-react-native | 47,613 |
| 17 | expo | 94,117 | react-native-keyboard-controller | 46,292 |
| 18 | react-native-keyboard-controller | 91,811 | @expo/ui | 44,414 |
| 19 | react-native-audio-api | 91,417 | packages/app | 40,442 |
| 20 | tailwind-variants | 88,314 | kinetrell | 37,308 |

`three`, `typegpu`, `react-native-skia`, `@tanstack/table-core`, `@legendapp/list`, `react-reconciler` and `react-native-audio-api` leave the native bundles entirely; `packages/ui` falls from 381,803 to 62,474 bytes. Android has the same order with the per-platform differences seen at baseline; both lists are in `main2-off/top20-android.txt` and `main2-on/top20-android.txt`. Treemaps: `main2-off/sme-<platform>.html`, `main2-on/sme-<platform>.html`.

## Probes and platform shaking

`grep -ao 'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]\{4\}'` over each `.js` and `.hbc`:

| Bundle | Without | With |
| --- | --- | --- |
| iOS JS and HBC | `CAMERA_IOS`, `SPATIAL_IOS`, `THEME`, `UI_IOS` | none |
| Android JS and HBC | `CAMERA_ANDROID`, `SPATIAL_ANDROID`, `THEME`, `UI_ANDROID` | none |

The `@acme/app` probe was already absent without the flags (BLOCKERS.md, "`@acme/app` probe is unreachable after D4").

With every probe gone, the probes no longer prove platform shaking, so two literals from live code were checked instead:

| Literal | Source | iOS with | Android with |
| --- | --- | --- | --- |
| `platform:"ios"` | `packages/ui/use-adaptive-navigation-placement.ts:57` | 4 | 0 |
| `platform:"android"` | same line, other branch | 0 | 4 |
| `addListener?.("changed"` | `packages/ui/reserved-regions.native.ts:84`, Android-only branch | 0 | 1 |

Same counts without the flags. `.ios.*` files appear only in the iOS map and `.android.*` only in the Android map.

## Protected modules

Checked in the with-flags source maps (`main2-on/protected-<platform>.txt`, script `protected.py` in the artifacts folder). All 17 module checks are present on both platforms: the worklets runtime (`react-native-worklets/src/index.ts`), `packages/ui/rn-globals-shim.ts`, `@rive-app/react-native/lib/index.js`, `packages/spatial/rive/RivePanel.native.tsx`, `packages/spatial/OrbitRivePanel.native.tsx`, `@expo-pico/core/build/src/immersive.js` (`registerImmersiveScene`), `apps/mobile/src/xr/OrbitImmersiveRoot.tsx`, `apps/mobile/index.js`, `apps/mobile/global.css` (Uniwind), `packages/theme/switch.native.ts` (`setThemePreference`), and the seven route files. The `[OrbitLab] Rive panel ready` string and the `VRQuestScene` root name are in both bundles.

Worklet count: `__workletHash` appears 1,269 times without the flags and 898 (iOS) / 899 (Android) with them. The missing ones belong to modules that left the graph (Skia, gesture-handler components the app does not use); every worklet in a kept module stays.

## Regression found and fixed: culori colour spaces

The first flagged smoke run drew Uniwind opacity classes at full opacity: `bg-royal-500/10` and `bg-carolina-400/5` on the screen headers (`packages/app/screens/parts.tsx:12-13`) came out solid blue. Cause, traced in the bundles and in `@expo/metro-config`:

1. Uniwind's native runtime resolves `colour/NN` classes with `colorMix` (`uniwind/src/core/native/native-utils.ts:52`), which calls culori's `parse()`.
2. culori registers its colour spaces in export initialisers: `export const rgb = useMode(modeRgb);` and 29 more (`culori/src/index.js` lines 266-295).
3. Uniwind imports only `formatHex`, `formatHex8`, `interpolate` and `parse`, so `rgb`, `hsl` and the rest are unused exports. `removeUnusedExports` in `@expo/metro-config/build/serializer/treeShakeSerializerPlugin.js` (lines 487-497) drops an unused `export const` declaration without checking its initialiser for side effects, even though culori lists `src/index.js` under `sideEffects`. The flagged bundle's `culori/src/index.js` module has no `useMode` call left.
4. `parse()` then knows no colour space, returns `undefined`, and `colorMix` falls back to the unmixed colour.

`apps/mobile/metro.config.js` now resolves `culori` to its own CommonJS build (`culori/require` → `bundled/culori.cjs`) on native. Metro does not tree-shake CommonJS, so the registrations stay. Cost: culori is 62,184 minified bytes in the flagged bundle; the size table above already includes it. After the change the headers match the flags-off build on both platforms (screenshots below).

The same Expo behaviour can hit any dependency that registers something in an unused `export const` initialiser. Only culori showed up in this smoke run.

## Smoke run

### Merge gate run (`main` at `70bb580` merged into this branch)

Release builds from the committed config (shell variables unset), no Metro. Both build logs print `Experimental tree shaking is enabled.`

- Android: `./gradlew assembleMobileRelease`, Hermes, signed with the debug key, `-x` on the two Viro `verifyMobileReleaseResources` tasks (BLOCKERS.md). The APK's `assets/index.android.bundle` is 5,278,648 bytes with no probe literals. Emulator `ForgeCompletion_API36` (API 36).
- iOS: `xcodebuild -configuration Release -sdk iphonesimulator` after `VIRO_IOS_PODS=skip pod install`. `main.jsbundle` has no probe literals. Simulator "Forge Completion iPhone Duo", iOS 27.1.
- Flags-off control: the same binary with only the JS bundle swapped (`expo export:embed` with both variables `0`, then `hermesc -O`; Android re-signed with `apksigner`). Its bundles carry all four probe literals for the platform.

| Step | iOS, flags on | Android, flags on | Flags off, same binary |
| --- | --- | --- | --- |
| App start | Pass: Showcase renders, header circles at their opacity | Pass | Pass on both; no `Invariant Violation` in either log |
| Gesture-driven animation | Pass: fling scroll on Showcase, Pulse to Burst on the Hybrid segmented control, tap-to-catch on Game | Pass: same steps | not repeated |
| Layout animation | Pass: kinetrell reveal on Showcase start | Pass | not repeated |
| Rive route | Hybrid "Signal studio" panel blank; log has `UnimplementedView: native component 'rive.RiveView' is not registered` | Hybrid rings drawn and switch to five fast rings on Burst. Orbit Lab: `[OrbitLab] Rive panel failed: Cannot convert argument of type class java.util.LinkedHashMap` | iOS: same blank panel and same log line. Android: same Orbit Lab error and the same blank stage |
| Late-loaded route | Pass: Game (started, ring moving), Immersive, Orbit Lab ("Native 3D preview unavailable", no Viro pods on a simulator), Native | Pass: Game, Immersive, Orbit Lab, Native | not repeated |

After the run, `main` gained #19 (rail menu position, JS only). With it merged, flags-on bundles swapped into the same two binaries have no probe literals and the app starts on both; on the Duo the menu button sits at the bottom of the rail (`smoke/ios/10-app-start-with-19.png`, `smoke/android/10-app-start-with-19.png`). The other steps were not repeated for #19.

The two Rive failures behave the same with the flags off, so they are not caused by tree shaking (BLOCKERS.md, "Rive on the iOS simulator and in Android Orbit Lab").

Artifacts, under `/Volumes/QNX/work/artifacts/uss-perf/lane-viro-dedupe/`:

- `smoke/android/flags-on-run.mp4`, `01-app-start.png` … `09-native.png`, `logcat-flags-on.txt`; `smoke/android/control-flags-off/` (start, Orbit Lab, `logcat.txt`)
- `smoke/ios/flags-on-run.mp4`, `flags-on-start.mp4`, `01-app-start.png` … `09-native.png`, `log-flags-on.txt`; `smoke/ios/control-flags-off/` (start, Hybrid Rive panel, `log.txt`)
- Build logs: `gradle-pr15-release.log`, `xcodebuild-release.log`; APK `pr15-release.apk`; size exports `pr15-off/`, `pr15-on/`

### Earlier run (`34030ce`)

Release builds, flags on, no Metro:

- iOS: `xcodebuild -configuration Release -sdk iphonesimulator`, Viro pods skipped (`VIRO_IOS_PODS=skip pod install`, as the Viro README requires for simulators), on the "Forge Completion iPhone Duo" simulator, iOS 27.1.
- Android: `./gradlew assembleMobileRelease` (Hermes, JS embedded, signed with the debug key) on the `ForgeCompletion_API36` emulator. `:react_viro` and `:viro_renderer` `verifyMobileReleaseResources` were skipped with `-x`; see BLOCKERS.md.

To compare like with like, each variant below swaps only `main.jsbundle` / `assets/index.android.bundle` in the same binary (`expo export:embed`, then `hermesc -O` with the Xcode script's flags; Android re-signed with `apksigner`).

| Step | iOS | Android |
| --- | --- | --- |
| App start, committed config | **Fails.** Splash screen forever; `Invariant Violation: Tried to register two views with the same name VRTAmbientLight` | not run (same JS failure expected; see below) |
| App start, flags off, same binary | **Fails** with the same error | not run |
| App start, flags on + Viro dedupe + culori fix | Pass | Pass |
| Gesture-driven animation | Pass: scroll fling on Showcase, segmented control on Hybrid, tap-to-catch on Game | Pass: same steps |
| Layout animation | Pass: kinetrell reveal on Showcase start | Pass |
| Rive route | Hybrid Rive panel: rings drawn on Android; blank on the iOS simulator in both flags-on and flags-off builds (`'rive.RiveView' is not registered`). Orbit Lab: "Native 3D preview unavailable" on iOS (no Viro pods on a simulator) | Orbit Lab opens; `[OrbitLab] Rive panel failed: Cannot convert argument of type class java.util.LinkedHashMap` in flags-on **and** flags-off builds |
| Late-loaded route | Pass: Game, Immersive, Native reached after start | Pass |

What the gate asked for that the app cannot show: no route mounts a Reanimated or Gesture Handler pan/pinch animation (`PaneDivider.native.tsx` is the only Gesture Handler user and no route renders it), so the gesture step used scroll and tap-driven animations. The "layout animation" is the kinetrell `MotionView` reveal; no route uses Reanimated `entering`/`exiting`/`layout`.

The Viro crash, the iOS RiveView registration and the Android Orbit Lab Rive error happen with the flags off too, so tree shaking did not cause them. The Viro crash blocked gate (c) on that base; #18 removed it.

#### Artifacts of the earlier run

Under `/Volumes/QNX/work/artifacts/uss-perf/lane-expo/smoke/`:

- `ios/attempt1-flags-on-stuck-on-splash.mp4`, `ios/attempt1-flags-on-splash.png`, `ios/attempt1-flags-on-log.txt`: committed config, crash at start.
- `ios/control-flags-off-log.txt`: flags off, same crash.
- `ios/flags-on-dedupe-run.mp4`, `ios/01-app-start.png` … `ios/10-native-detail.png`: flags on + dedupe, before the culori fix (solid header circles).
- `ios/control-flags-off-dedupe/`: flags off + dedupe (correct header circles, same blank Rive panel).
- `ios/flags-on-dedupe-culori/run-part1.mp4`, `run-part2.mp4`, `01-app-start.png`, `06-hybrid-burst-rive-panel.png`, `07-game-running.png`, `09-orbit-lab-open.png`, `log.txt`: flags on + dedupe + culori fix.
- `android/flags-on-dedupe-run.mp4`, `android/01-app-start.png` … `android/09-orbit-lab-open.png`, `flags-on-dedupe-logcat.txt`: Gradle release APK, flags on + dedupe, before the culori fix.
- `android/control-flags-off-dedupe/`: flags off + dedupe.
- `android/flags-on-dedupe-culori/run.mp4`, `01-app-start.png`, `06-hybrid-rive-panel-burst.png`, `07-game-running-after-taps.png`, `09-orbit-lab-open.png`, `10-native.png`, `logcat.txt`: flags on + dedupe + culori fix.

## Commands

```sh
source /Volumes/QNX/work/uss-env.sh
A=/Volumes/QNX/work/artifacts/uss-perf/lane-expo
cd apps/mobile
# without: both variables 0; with: both unset (metro.config.js default)
EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=0 EXPO_UNSTABLE_TREE_SHAKING=0 \
  npx expo export --platform ios --source-maps --clear --output-dir $A/main2-off/expo-ios-hbc
npx expo export --platform ios --source-maps --clear --output-dir $A/main2-on/expo-ios-hbc
# … same with --no-bytecode, and for android
grep -ao 'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]\{4\}' <bundle> | sort | uniq -c
npx -y source-map-explorer@2.5.3 <bundle>.js <bundle>.js.map --no-border-checks --json > sme.json
python3 -I docs/perf/scripts/sme-top.py sme.json
```

Scripts used for the tables (`export.sh`, `measure.sh`, `srcdiff.py`, `protected.py`, `embed-ios.sh`, `embed-android.sh`, `build-ios.sh`, `build-android.sh`) are in the artifacts folder.
