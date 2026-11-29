# Dependencies (Phase 5)

Phase 5 of the tree-shaking work: for the largest dependencies, is each one used, and is any declared dependency unused. Decisions D9, D11 and D11b in `DECISIONS.md` govern this page. D11 removes dependencies with zero importers; D11b records in-use dependencies that have a smaller alternative and defers every swap.

- Date: 2026-11-28
- Base commit: `34030ce` (main after D10).
- Raw output: `/Volumes/QNX/work/artifacts/uss-perf/lane-deps/` (`before/`, `after/`, `d9/`, `ci/`, plus autolinking snapshots).

## How bytes were measured

Native bytes are minified JS bytes per package from the `expo export --no-bytecode` source maps of the base commit, read with source-map-explorer 2.5.3 (`--no-border-checks`) and grouped by the last `node_modules/<name>` in each source path, as in `scripts/sme-top.py`. The base commit's bundles are the D5 "after" bundles byte for byte (iOS 8,626,953 JS / 10,172,432 `.hbc`; Android 8,732,451 / 10,384,972). source-map-explorer leaves about 4% of each bundle unattributed (BLOCKERS.md), so package figures are close, not exact.

Web bytes are the Turbopack analyzer's uncompressed client bytes from the Step 1 baseline (`93912cb`, before D1). D1 re-split the Rive and Viro chunks across routes but did not change which packages ship, so the per-package totals still hold. No later lane re-ran `next analyze`.

## Largest dependencies

The 20 largest packages on native plus the large web-only ones. "Used" names the workspace that imports the package (or the package that depends on it). None of these is unused, so none was removed.

| Package | Web client | iOS | Android | Used by | Action |
| --- | ---: | ---: | ---: | --- | --- |
| three | 0 | 1,295,172 | 1,295,172 | `@acme/ui` (`three/`, `gpu/`, `backgrounds/`) | kept; see D11b |
| @reactvision/react-viro | 65,774 | 1,142,454 | 1,145,596 | `@acme/spatial`, both apps | kept |
| react-native-reanimated | 126,365 | 630,054 | 629,686 | `@acme/ui`, `@acme/app`, kinetrell | kept |
| react-native | 0 | 608,245 | 612,370 | everything native | kept |
| expo-router | 0 | 486,006 | 480,189 | `apps/mobile` routes | kept |
| typegpu | 314,251 | 464,573 | 464,573 | `@acme/ui` GPU foundation | kept |
| react-native-skia | 0 | 243,115 | 243,116 | `@acme/ui` | kept |
| @tanstack/table-core | 0 | 207,379 | 207,379 | `@tanstack/react-table` in `@acme/ui` `DataTable` | kept; see D11b |
| react-native-gesture-handler | 0 | 173,161 | 174,667 | `@acme/ui`, kinetrell | kept |
| @legendapp/list | 0 | 150,787 | 151,368 | `@acme/ui` lists | kept |
| react-reconciler | 0 | 116,467 | 116,467 | dependency of react-native-skia | kept |
| @expo/ui | 11,792 | 114,911 | 114,289 | `@acme/ui` | kept |
| culori | 0 | 110,657 | 110,657 | dependency of uniwind | kept; see D11b |
| react-native-svg | 0 | 109,886 | 110,247 | `@acme/ui`, peer of lucide-react-native and sonner-native | kept |
| react-native-worklets | 7,186 | 97,401 | 97,401 | `@acme/camera`, Reanimated | kept |
| expo | 0 | 94,117 | 94,121 | `apps/mobile` | kept |
| react-native-keyboard-controller | 0 | 91,811 | 94,981 | `@acme/ui` | kept |
| react-native-audio-api | 0 | 91,417 | 92,173 | `@acme/ui` `audio/` | kept |
| tailwind-variants | 79,482 | 88,314 | 88,314 | `@acme/ui` | kept; see D11b |
| react-native-screens | 0 | 68,922 | 63,916 | expo-router | kept |
| lucide-react-native | 0 | 52,827 | 52,827 | `@acme/ui` `icons.native.tsx` (92 per-icon imports since D5) | kept |
| tailwind-merge | 28,636 | 31,993 | 31,993 | `@acme/ui` | kept; see D11b |
| @rive-app/webgl2 | 356,898 | 0 | 0 | `@rive-app/react-webgl2` in `@acme/spatial` | kept; see D11b |
| gsap | 113,389 | 0 | 0 | kinetrell's web adapter, reached from `@acme/app` `ShowcaseReveal.web.tsx` | kept; see D11b |
| react-native-web | 185,932 | 0 | 0 | `apps/web` alias for `react-native` | kept |
| next | 566,913 | 0 | 0 | `apps/web` | kept |

## Removed (D11)

A dependency was removed only if no file in the workspace that declares it imports it, and it is not a config plugin, a peer another installed package needs, or a native module that autolinking needs. Each one was checked with `git grep` over source, config files (Babel, Metro, Next, `app.config.ts` plugins, ESLint, Vitest, Storybook `main.ts`), `tooling/` scripts, CI and native config, and against every `package.json` under `node_modules/.pnpm` for `dependencies` and `peerDependencies`.

pnpm 12.8.1 installs isolated here: it no longer reads `node-linker=hoisted` from `.npmrc` (the comment in `apps/storybook/.storybook/main.ts` says the same, and `apps/web/node_modules` holds only symlinks into `.pnpm`). A bundler resolves an import from the importing file's own package, so a declaration in an app that no app file imports is not on any module graph.

| Workspace | Removed | Proof |
| --- | --- | --- |
| `apps/mobile` | `@expo-pico/platform-service-common` | No import anywhere in the repo. No installed package depends on it or lists it as a peer, including `@expo-pico/core`. It has no `android/`, `ios/` or `expo-module.config.json`, so autolinking never saw it. |
| `apps/mobile` | `@tanstack/react-pacer`, `solito`, `zustand`, `lucide-react-native` | JS only. No import in `apps/mobile`. The importers are `packages/ui`, `packages/app`, `packages/camera` and `packages/spatial`, and each declares the package itself. |
| `apps/mobile`, `apps/web`, `apps/storybook` | `canvaskit-wasm` | No import anywhere. `react-native-skia` 3.13.1 depends on `canvaskit-wasm` 0.41.1 exactly, and `tooling/copy-skia-web-assets.mjs` resolves it through `react-native-skia`. The lockfile still resolves 0.41.1. |
| `apps/web` | `kinetrell`, `react-native-css`, `zustand` | No import in `apps/web`. `@acme/app` imports and declares `kinetrell`; `@acme/ui` imports and declares `react-native-css`; four packages import and declare `zustand`. Removing `kinetrell` drops a second kinetrell instance that only `apps/web` resolved. |
| `apps/web` | `gsap`, `@gsap/react` | No import in `apps/web`. The ESLint rule that names `gsap` was scoped to `components/home/motion.ts`, which no longer exists. The web bundle's GSAP is the 3.15.0 that pnpm installs for `@acme/app`'s kinetrell: the base commit's client chunks contain `"3.15.0"` three times and `"3.15.1"` (this declaration) zero times. `lenis` stays, because `app/globals.css` imports `lenis/dist/lenis.css`. |
| `apps/web` | `web-vitals` (dev) | No import. `eslint-config-next/core-web-vitals` is a config inside `eslint-config-next`, and Next ships its own copy at `next/dist/compiled/web-vitals`. |
| `apps/web` | `@eslint/eslintrc` (dev) | `eslint.config.mjs` is a flat config with no `FlatCompat`. ESLint depends on `@eslint/eslintrc` itself, so it stays installed. |
| `apps/storybook` | `vite-plugin-react-native-web` (dev) | `.storybook/main.ts` does not load it; it sets the `react-native-web` aliases and `optimizeDeps` by hand. |
| `apps/storybook` | `@vitest/coverage-v8` (dev) | Optional peer of Vitest, loaded only for coverage runs. `vitest.config.ts` has no `coverage` block, and no script or CI step passes `--coverage`. |
| `packages/ui` | `@expo/material-symbols` | No import anywhere; no installed package depends on it. |
| `packages/ui` | `expo-glass-effect` | No import in the repo. `expo-router` 58.0.33 depends on it, so it stays installed and autolinked. |
| `packages/ui` | `expo-symbols` | Removed 2026-11-28, after D11 (STRIKE, below). No import anywhere; `packages/ui` was its only declarer, so autolinking linked its iOS native module for nothing. `expo-router` 58.0.33 still lists it as an optional peer and loads it inside `try { require('expo-symbols') }` (`build/optional-libraries/expo-symbols.js`); pnpm keeps installing it for `expo-router`, so that `require` still resolves, and only the native link goes. iOS still links: `pod install` and a simulator Debug build pass without it (below). |

The catalog entries that only these declarations used (`expo-glass-effect`, `@expo/material-symbols`, `canvaskit-wasm`, `gsap`, `@gsap/react`, `vite-plugin-react-native-web`, `@eslint/eslintrc`) were removed from `pnpm-workspace.yaml`. `canvaskit-wasm` stays in `minimumReleaseAgeExclude` because Skia still installs it.

The lockfile lost 9 packages (`@expo-pico/platform-service-common`, `@expo/material-symbols`, `flow-remove-types`, `gsap@3.15.1`, `node-modules-regexp`, `pirates@3.0.2`, `vite-plugin-react-native-web`, `vlq@0.2.3`, `web-vitals`) and 20 snapshots (the second kinetrell instance and the peer variants that hung off the removed declarations).

### Kept although no workspace file imports them

| Workspace | Package | Why it counts as used |
| --- | --- | --- |
| `apps/mobile` | Native modules imported only by packages (`react-native-reanimated`, `-screens`, `-safe-area-context`, `-svg`, `-skia`, `-vision-camera*`, `-nitro-*`, `nitro-core`, `nitro-canvas-in-Vision`, `@rive-app/react-native`, `react-native-audio-api`, `react-native-pulsar`, `expo-asset`, `expo-paste-input`, `expo-drag-drop-content-view`) | Native code the app binary links. The app declares them so the version the binary links is the app's choice. |
| `apps/mobile` | `@metavr/layout-compat`, `@metavr/layout-window-compat` | Optional peers of `@reactvision/react-viro` with Android code; autolinked. |
| `apps/mobile` | `expo-system-ui` | Config plugin behind `userInterfaceStyle: 'automatic'` in `app.config.ts`. |
| `apps/mobile` | `expo-constants`, `expo-linking`, `react-dom`, `react-native-web`, `@expo/metro-runtime`, `@expo/dom-webview` | Peers of `expo-router` or `expo`. |
| `apps/mobile`, `packages/app` | `@react-native/metro-config` | Required peer of `react-native-worklets`; without it pnpm installs 0.87.x. |
| `packages/ui` | `@typegpu/gl`, `@shopify/react-native-skia` | Peer of `@typegpu/three`; alias that `react-native-graph` imports. |
| `apps/storybook`, `apps/mobile` | `react-native-skia` | `tooling/copy-skia-web-assets.mjs` resolves it from each app manifest. |
| `apps/web` | `lenis` | `app/globals.css` imports its stylesheet. |

## Effect of the removals

No module left any bundle, because none of the removed declarations was on a module graph.

| Target | Metric | Before (`34030ce`) | After | Change |
| --- | --- | ---: | ---: | ---: |
| web `/` | first-load gzip | 231,965 | 231,965 | 0 |
| web `/_not-found` | first-load gzip | 184,157 | 184,157 | 0 |
| web `/game` | first-load gzip | 306,447 | 306,447 | 0 |
| web `/hybrid` | first-load gzip | 406,079 | 406,079 | 0 |
| web `/immersive` | first-load gzip | 231,495 | 231,495 | 0 |
| web `/native` | first-load gzip | 230,858 | 230,858 | 0 |
| iOS | Hermes `.hbc` bytes | 10,172,432 | 10,172,432 | 0 |
| Android | Hermes `.hbc` bytes | 10,384,972 | 10,384,972 | 0 |

The web client chunks have the same SHA-1 before and after (only the build-ID directory name differs), and the four native bundles keep their content-hash file names (`index-94a4823a…hbc`, `index-cd2a403a…js`, `index-71c3ff0e…hbc`, `index-f991ddb3…js`). Probe results match the base commit on every target.

Native autolinking is unchanged: `expo-modules-autolinking resolve` and `expo-modules-autolinking react-native-config` list the same modules for iOS and Android before and after (snapshots `autolink-*.json` and `rnconfig-*.json` in the raw output).

## D9: `@acme/spatial` and `@acme/theme` in `transpilePackages`

No effect, so no PR. With both names added to `transpilePackages` in `apps/web/next.config.ts`, `next build` produced the same first-load bytes on all six routes (table below) and client chunks with the same SHA-1 as the base commit. Four server files changed hash; client output did not. Both are workspace packages that apps/web already compiles from TypeScript source without the entry, so the list changed neither resolution nor size. The change was reverted.

| Route | Gzip without | Gzip with | Raw without | Raw with |
| --- | ---: | ---: | ---: | ---: |
| `/` | 231,965 | 231,965 | 723,296 | 723,296 |
| `/_not-found` | 184,157 | 184,157 | 600,322 | 600,322 |
| `/game` | 306,447 | 306,447 | 1,047,391 | 1,047,391 |
| `/hybrid` | 406,079 | 406,079 | 1,364,443 | 1,364,443 |
| `/immersive` | 231,495 | 231,495 | 741,843 | 741,843 |
| `/native` | 230,858 | 230,858 | 731,960 | 731,960 |

## In-use dependencies with a smaller alternative (D11b, deferred)

No swap was made. Each row is a candidate for a later decision.

| Package | Size | Alternative | Why deferred |
| --- | --- | --- | --- |
| three | 1,295,172 bytes on each native bundle (three.webgpu, three.core, three.tsl) | Keep three on web and move the native WebGPU scenes behind a platform fork or a lazily required module | Metro has no lazy chunks, so a native gain needs the scenes off the startup graph; that is a code and startup-order change, not a dependency swap. |
| @tanstack/react-table (table-core) | 207,379 native; not in the web top 20 | Hand-written sort and page state for `DataTable` | `DataTable` keeps sorting, page, pane width and expanded rows in table state; a rewrite is a feature change with its own tests. |
| tailwind-variants + tailwind-merge | 120,307 native, 108,118 web | `class-variance-authority` plus `clsx`, without class merging | Every `tv()` call in `@acme/ui` would change, and dropping the merge changes which class wins when callers pass `className`. |
| culori | 110,657 native | none at this level | It comes in through uniwind, not through repo code. Only an upstream change in uniwind removes it. |
| @rive-app/webgl2 | 356,898 web | `@rive-app/canvas` (Canvas 2D renderer) | A different renderer changes what the Rive panel draws, so it needs a visual parity check on `/game` and `/hybrid`, which this lane did not run. |
| gsap | 113,389 web (3.15.0, via kinetrell) | none | Kinetrell is the one motion abstraction over GSAP, ScrollTrigger and Lenis (catalog comment), so GSAP stays while Kinetrell does. A separate note: the bundled copy is the 3.15.0 that pnpm auto-installs for kinetrell's peers, not the catalog's former 3.15.1 pin. Declaring the peers in `@acme/app` would change the version that ships, which is a swap. |

## `expo-symbols` (STRIKE, 2026-11-28)

Decided with the product-decisions skill. BUILD does not apply: no screen renders an SF Symbol, `packages/ui` exports no `SymbolView` wrapper, and no route uses `NativeTabs`. In `expo-router` 58.0.33 the only caller of `requireExpoSymbols()` is `build/native-tabs/utils/materialIconConverter.android.js`, for `NativeTabs.Trigger.Icon` `md` icons on Android, The Android bundle carries that file and `optional-libraries/expo-symbols.js`; their two error messages are the only `expo-symbols` strings in it. Nothing is blocked on a decision, so DEFER does not apply either. STRIKE: remove the declaration and the catalog entry. It returns when a component in `packages/ui` imports `expo-symbols`; declare it there in the same change.

Evidence: `expo-modules-autolinking search -p apple` in `apps/mobile` lists 23 modules with the declaration and 22 without (the missing one is `expo-symbols`). `expo export --source-maps` with the change gives iOS `.hbc` 5,100,964 bytes and Android 5,278,980, the same as `budgets.json`'s measured values.

iOS, on `c3d0080` (this change on `main` at `d931aaa`), after `expo prebuild --platform ios --clean`: `VIRO_IOS_PODS=skip pod install` (the Viro simulator-slice lane has not merged) finishes with 132 dependencies and 133 pods, and `Podfile.lock` has no `ExpoSymbols`. `xcodebuild -scheme SpatialStarter -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator'` (Xcode 27.1, iOS 27.1 SDK) ends `** BUILD SUCCEEDED **` with 0 `error:` lines. In the built `SpatialStarter.debug.dylib`, `nm` finds 122 `ExpoAsset`/`ExpoFont` symbols and none matching `ExpoSymbols`, `SymbolModule` or `SymbolView`. The app was built, not run: this machine has no iOS simulator runtime installed (`xcrun simctl list runtimes` is empty, as #29 also found). Logs: `/Volumes/QNX/work/artifacts/uss-perf/lane-leftovers/pod-install.log` and `xcodebuild-debug.log`.

