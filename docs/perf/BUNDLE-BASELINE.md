# Bundle baseline

Step 1 of the tree-shaking work (§0 of the brief). Nothing in bundler config, `package.json` or app imports changed for this measurement. The only source change is one probe module per shared package, described under [Probes](#known-unused-probes).

- Date: 2026-11-28
- Base commit: `a01424fbc3948ae7f6580480fba46bcc90dd7d27` (main), plus the probe modules in this branch (`perf/bundle-baseline`). All builds ran on that tree with the probes in place.
- Machine: macOS (Darwin 27.0.0, arm64), Node 24.15.0, pnpm 12.8.1.
- References read before measuring, per the brief:
  - `~/.claude/skills/callstack-react-native-best-practices/references/bundle-analyze-js.md`
  - `~/.claude/skills/callstack-react-native-best-practices/references/bundle-tree-shaking.md`

Large outputs (treemaps, analyzer UI, the bundles themselves, build logs) live outside the repo in `/Volumes/QNX/work/artifacts/uss-perf/baseline/`. The small summaries next to this file in `docs/perf/baseline/` are copies of the files the tables below were built from, and `docs/perf/scripts/` holds the scripts that produced them.

## Targets and bundlers

| Target | Bundler (version from `pnpm-lock.yaml`, confirmed by resolving from the app) | Production build |
| --- | --- | --- |
| `apps/web` | Next.js 16.4.6 with **Turbopack** (build log prints `Next.js 16.4.6 (Turbopack)`; `next.config.ts` notes webpack fails on the pnpm symlink tree). Babel also runs: the build prints `Using external babel configuration from apps/web/babel.config.js` (`next/babel` preset + `unplugin-typegpu/babel`). | `next build` |
| `apps/mobile` iOS and Android | Metro 0.87.1 through Expo CLI (`@expo/cli` 58.1.22, `@expo/metro-config` 58.0.24, `expo` 58.1.0), React Native 0.88.1, `babel-preset-expo` 58.0.27, `hermes-compiler` 260318099.0.5. `@callstack/repack` and `@rnx-kit/metro-serializer-esbuild` are not installed. | `expo export` |
| `apps/storybook` | Storybook 10.6.9 with `@storybook/react-vite`, Vite 8.4.0 | `storybook build` |

`packages/config` is tooling (TypeScript, ESLint, Prettier and Jest presets) with no runtime entry, so it is not a bundle input and has no probe.

## Sizes

### apps/web (Turbopack)

Client JS per route, first load. The chunk list per route comes from `<distDir>/diagnostics/route-bundle-stats.json`, which `next build` 16.4.6 writes (the CLI no longer prints sizes; see `next/dist/docs/01-app/03-api-reference/06-cli/next.md`, "v16.0.0: The JS bundle size metrics have been removed from `next build`"). Gzip is `zlib.gzipSync(level 9)` over each chunk file, summed. "Route-only" counts chunks that are not shared by every route.

| Route | Chunks | Raw bytes | Gzip bytes | Route-only gzip bytes |
| --- | ---: | ---: | ---: | ---: |
| `/` | 10 | 723,296 | 231,965 | 47,808 |
| `/_not-found` | 8 | 600,322 | 184,157 | 0 |
| `/game` | 11 | 1,145,780 | 338,592 | 154,435 |
| `/hybrid` | 14 | 1,462,832 | 438,298 | 254,141 |
| `/immersive` | 11 | 1,122,231 | 328,514 | 144,357 |
| `/native` | 11 | 731,960 | 230,858 | 46,701 |

Raw bytes match `firstLoadUncompressedJsBytes` in `route-bundle-stats.json` for every route.

Shared chunks (loaded by all six routes, 184,157 gzip bytes together):

| Chunk | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| `28cq18o0mqion.js` | 229,318 | 71,622 |
| `2nec_ubibl2tk.js` | 165,996 | 45,529 |
| `0pc1yhea7nqwm.js` | 95,964 | 31,165 |
| `3edj4m38h23hz.js` | 45,519 | 17,519 |
| `3v-k-jv8o2ulx.js` | 33,921 | 8,850 |
| `turbopack-2u1d16houkiyo.js` | 9,974 | 3,905 |
| `122fp6ks92r7o.js` | 14,268 | 3,602 |
| `3lphq0so_ptw7.js` | 5,362 | 1,965 |

The largest non-shared chunk is `2fdixh-i5n0p4.js` (478,785 raw, 129,486 gzip), loaded by `/game`, `/hybrid` and `/immersive`. All 26 JS files under `static/chunks` total 2,153,443 raw and 662,975 gzip bytes. The full per-chunk list is in `docs/perf/baseline/web-sizes.json`. Chunk hashes change every build, so compare by route, not by chunk name.

### apps/mobile (Metro, Hermes)

`expo export` was run four times: with Hermes bytecode (the default) and with `--no-bytecode` to get the minified JS that Hermes compiles. Both are production, minified, with source maps.

| Platform | Modules | Minified JS bytes | Minified JS gzip | Hermes `.hbc` bytes | `.hbc` gzip |
| --- | ---: | ---: | ---: | ---: | ---: |
| iOS | 6,307 | 10,817,635 | 2,271,847 | 12,034,824 | 4,457,157 |
| Android | 6,316 | 10,923,137 | 2,315,308 | 12,151,064 | 4,546,401 |

The brief's budget metric for native is Hermes bytecode bytes, so the `.hbc` column is the number later phases compare against.

### apps/storybook (Vite)

207 JS files, 10,635,089 raw bytes, 2,787,683 gzip bytes (level 9). The largest are Storybook's own manager runtime (`sb-manager/globals-runtime.js`, 3,310,137 raw), `assets/iframe-*.js` (1,155,666) and `assets/three.webgpu-*.js` (1,118,352). This target had no treemap at baseline; the CI job uploads one now (see [CI guard](#ci-guard-phase-6)).

## What is in the bundle

### Treemaps

| Target | Tool | File |
| --- | --- | --- |
| web | `next analyze --output --snapshot baseline` (the Turbopack analyzer documented in the installed `next/dist/docs/01-app/02-guides/package-bundling.md`) | `/Volumes/QNX/work/artifacts/uss-perf/baseline/web-next-analyze/diagnostics/analyze/` (open `analyze.html`, or run `next analyze` to serve it); graph export `web-analyze-graph.jsonl` |
| iOS | source-map-explorer 2.5.3, `--no-border-checks` | `/Volumes/QNX/work/artifacts/uss-perf/baseline/sme-ios.html` (data: `sme-ios.json`) |
| Android | source-map-explorer 2.5.3, `--no-border-checks` | `/Volumes/QNX/work/artifacts/uss-perf/baseline/sme-android.html` (data: `sme-android.json`) |
| storybook | none | not produced |

source-map-explorer attributes 10,290,316 of 10,817,635 iOS bytes to sources (520,553 unmapped, 251,122 with no source); Android is 10,314,047 of 10,923,137 (602,311 unmapped). `bundle-analyze-js.md` warns this tool can lose information on Metro maps, so treat per-module figures as close, not exact.

The web analyzer runs its own production build, so its chunk names differ from the `next build` above. Its client total (2,274,415 bytes across 937 module/chunk pairs) equals the `next build` static chunks plus the 126,915-byte `skia-wasm` loader that Turbopack emits under `static/media/`.

### Top 20 modules

Web client, bytes in client chunks (analyzer's uncompressed size, then its `compressed_size`):

| # | Module | Bytes | Compressed |
| ---: | --- | ---: | ---: |
| 1 | `@rive-app/webgl2/rive.js` | 356,898 | 90,149 |
| 2 | `next/dist/compiled/react-dom/cjs/react-dom-client.production.js` | 203,368 | 63,935 |
| 3 | `static/media/skia-wasm.*.js` (skia-wasm loader, emitted asset) | 126,915 | 30,064 |
| 4 | `next/dist/build/polyfills/polyfill-nomodule.js` | 112,594 | 39,434 |
| 5 | `gsap/gsap-core.js` | 51,258 | 19,526 |
| 6 | `skia-wasm/dist/lib/index.js` | 35,995 | 11,641 |
| 7 | `tailwind-variants/dist/config-entry.js` | 34,858 | 10,879 |
| 8 | `gsap/ScrollTrigger.js` | 34,433 | 14,118 |
| 9 | `typegpu/tgsl/wgslGenerator.js` | 30,058 | 9,455 |
| 10 | `tailwind-merge/dist/bundle-mjs.mjs` | 28,636 | 8,773 |
| 11 | `react-native-web/dist/vendor/react-native/VirtualizedList/index.js` | 26,069 | 7,386 |
| 12 | `tailwind-variants/dist/chunk-RIONEO55.js` | 25,860 | 10,552 |
| 13 | `next/.../react-server-dom-turbopack-client.browser.production.js` | 24,065 | 7,781 |
| 14 | `next/dist/client/components/segment-cache/cache.js` | 20,060 | 6,403 |
| 15 | `@rive-app/react-webgl2/dist/index.js` | 19,228 | 5,630 |
| 16 | `@reactvision/viro-web-renderer/dist/sceneApi.js` | 19,097 | 4,815 |
| 17 | `gsap/CSSPlugin.js` | 18,735 | 7,808 |
| 18 | `typegpu/std/numeric.js` | 17,151 | 3,149 |
| 19 | `react-native-web/dist/modules/createDOMProps/index.js` | 16,374 | 5,208 |
| 20 | `typegpu/resolutionCtx.js` | 15,073 | 4,980 |

`polyfill-nomodule.js` is the `polyfillFiles` entry in `build-manifest.json`, served with `nomodule`, so modern browsers do not download it.

Native, minified bytes from source-map-explorer. iOS and Android have the same top 20 in the same order; Android figures differ only in rows 5, 6 and 18.

| # | Module | iOS bytes | Android bytes |
| ---: | --- | ---: | ---: |
| 1 | `lucide-react-native/dist/esm/lucide-react-native.mjs` | 722,839 | 722,839 |
| 2 | `three/build/three.webgpu.js` | 507,656 | 507,656 |
| 3 | `three/build/three.core.js` | 420,065 | 420,065 |
| 4 | `three/build/three.tsl.js` | 367,451 | 367,451 |
| 5 | `apps/mobile/global.css` (Uniwind output) | 244,099 | 244,780 |
| 6 | `@legendapp/list/react-native.mjs` | 150,787 | 151,368 |
| 7 | `react-native/Libraries/Renderer/implementations/ReactFabric-prod.js` | 133,370 | 133,370 |
| 8 | `react-reconciler/cjs/react-reconciler.production.js` | 116,222 | 116,222 |
| 9 | `expo/virtual/streams.js` | 62,513 | 62,513 |
| 10 | `react-native-pulsar/src/Presets.ts` | 51,180 | 51,180 |
| 11 | `tailwind-variants/dist/config-entry.js` | 38,189 | 38,189 |
| 12 | `typegpu/tgsl/wgslGenerator.js` | 37,103 | 37,103 |
| 13 | `@tanstack/table-core/dist/static-functions.js` | 33,013 | 33,013 |
| 14 | `tailwind-merge/dist/bundle-mjs.mjs` | 31,993 | 31,993 |
| 15 | `whatwg-url-minimum/dist/whatwg-url-minimum.mjs` | 30,230 | 30,230 |
| 16 | `@typegpu/gl/glslGenerator.js` | 28,689 | 28,689 |
| 17 | `kinetrell/dist/native/index.mjs` | 28,126 | 28,126 |
| 18 | `@react-native/virtualized-lists/Lists/VirtualizedList.js` | 27,109 | 27,108 |
| 19 | `@reactvision/react-viro/dist/index.js` | 26,975 | 26,975 |
| 20 | `tailwind-variants/dist/chunk-RIONEO55.js` | 26,918 | 26,918 |

### Top 20 dependencies

Module bytes summed per package (last `node_modules/<name>` in the path; workspace code grouped as `packages/<name>` or `apps/<name>`).

| # | Web client | Bytes | iOS | Bytes | Android | Bytes |
| ---: | --- | ---: | --- | ---: | --- | ---: |
| 1 | next | 566,913 | lucide-react-native | 1,957,205 | lucide-react-native | 1,957,205 |
| 2 | @rive-app/webgl2 | 356,898 | three | 1,295,172 | three | 1,295,172 |
| 3 | typegpu | 314,251 | @reactvision/react-viro | 1,142,454 | @reactvision/react-viro | 1,145,596 |
| 4 | react-native-web | 185,932 | react-native-reanimated | 630,054 | react-native-reanimated | 629,686 |
| 5 | skia-wasm loader (emitted asset) | 126,915 | react-native | 608,245 | react-native | 612,370 |
| 6 | react-native-reanimated | 126,365 | expo-router | 486,006 | expo-router | 480,189 |
| 7 | gsap | 113,389 | typegpu | 464,573 | typegpu | 464,573 |
| 8 | tailwind-variants | 79,482 | packages/ui | 380,296 | packages/ui | 380,692 |
| 9 | @reactvision/react-viro | 65,774 | apps/mobile | 247,157 | apps/mobile | 247,838 |
| 10 | packages/ui | 64,791 | react-native-skia | 243,115 | react-native-skia | 243,116 |
| 11 | packages/app | 43,011 | @tanstack/table-core | 207,379 | @tanstack/table-core | 207,379 |
| 12 | skia-wasm | 35,995 | react-native-gesture-handler | 173,161 | react-native-gesture-handler | 174,667 |
| 13 | @reactvision/viro-web-renderer | 28,944 | @legendapp/list | 150,787 | @legendapp/list | 151,368 |
| 14 | tailwind-merge | 28,636 | react-reconciler | 116,467 | react-reconciler | 116,467 |
| 15 | @rive-app/react-webgl2 | 19,228 | @expo/ui | 114,911 | @expo/ui | 114,289 |
| 16 | semver | 18,342 | culori | 110,657 | culori | 110,657 |
| 17 | @expo/ui | 11,792 | react-native-svg | 109,886 | react-native-svg | 110,247 |
| 18 | packages/spatial | 7,983 | react-native-worklets | 97,401 | react-native-worklets | 97,401 |
| 19 | react-native-worklets | 7,186 | expo | 94,117 | react-native-keyboard-controller | 94,981 |
| 20 | @react-native/normalize-colors | 7,157 | react-native-keyboard-controller | 91,811 | expo | 94,121 |

`lucide-react-native` declares `"sideEffects": false` and ships ESM, yet its whole 722,839-byte ESM entry is in both native bundles. That matches the probe result below: Metro keeps unused exports in this configuration.

## Module format

### Workspace packages

All six runtime packages are consumed as TypeScript source (no build step). Every entry is ESM syntax. The only `require()` calls in package source load assets (fonts, `.riv` files, the camera model) or are a lazy optional load (`packages/ui/haptics.native.ts:32`, `react-native-pulsar`).

| Package | `type` | `main` | `module` | `exports` | `sideEffects` |
| --- | --- | --- | --- | --- | --- |
| `@acme/app` | - | `./index.ts` | - | `.` | `["*.css"]` |
| `@acme/assets` | - | `./index.ts` | - | `.`, `./rive` | not set |
| `@acme/camera` | - | `./index.ts` | - | `.` | not set |
| `@acme/spatial` | - | `./index.ts` | - | `.`, `./rive` (`react-native` / `default` conditions) | not set |
| `@acme/theme` | `module` | `./index.ts` | - | `.`, `./theme.css`, `./theme-native.css`, `./switch` (`react-native` / `default`) | not set |
| `@acme/ui` | - | `./index.ts` | - | 16 subpaths (`.`, `./tw`, `./primitives`, `./html`, `./gpu`, `./three`, `./skia-wasm`, `./neon`, `./elements`, `./progress`, `./haptics`, `./icons`, `./native`, `./admin`, `./adaptive-panes`, `./adaptive-panes/parts`) | `["./rn-globals-shim.ts", "*.css"]` |
| `@acme/config` | - | - | - | tooling subpaths only | not set |

### Large dependencies

From each package's own `package.json`, resolved from the workspace that depends on it. Full rows, including `exports` condition names, are in `docs/perf/baseline/deps-format.tsv`.

| Package | Version | Format | `sideEffects` | Notes |
| --- | --- | --- | --- | --- |
| lucide-react-native | 1.81.0 | ESM + CJS | `false` | `react-native` field points at the ESM build |
| three | 0.187.0 | ESM (`type: module`) + CJS | `["./src/nodes/**/*"]` | bundle uses `build/three.webgpu.js`, `three.core.js`, `three.tsl.js` |
| @reactvision/react-viro | 3.3.0-moyo.1 | `main` = `module` = `dist/index.js` | not set | vendored tarball |
| react-native-reanimated | 4.7.1 | ESM + CJS, `react-native` = `src/index` | 8-entry array | |
| react-native | 0.88.1 | CJS / Flow source | not set | |
| expo-router | 58.0.33 | `main` = `build/index.js`, `expo-source` condition | `["rsc/entry.js","entry-classic.js","entry.js"]` | |
| typegpu | 0.12.12 | ESM (`type: module`) | `false` | |
| react-native-skia / @shopify/react-native-skia | 3.13.1 | ESM + CJS, `react-native` = `src/index.ts` | not set | |
| @tanstack/react-table | 9.3.1 | ESM (`type: module`) | `false` | bundle carries `@tanstack/table-core` |
| react-native-gesture-handler | 3.2.1 | ESM, `react-native` = `src/index.ts` | not set | two copies in the store |
| @legendapp/list | 3.9.1 | ESM via `exports` only | `false` | |
| @expo/ui | 58.0.30 | `exports` with `expo-source` / `default` | `["*.fx.js","*.fx.ts"]` | |
| culori | 4.0.2 | ESM (`type: module`) + CJS | 3-entry array | |
| react-native-svg | 15.16.0 | ESM + CJS | not set | |
| react-native-worklets | 0.13.0 | ESM, `react-native` = `src/index` | 6-entry array | |
| react-native-keyboard-controller | 1.22.7 | ESM + CJS | not set | |
| react-native-pulsar | 1.7.0 | `main` = `lib/module/index.js` | not set | |
| tailwind-variants | 4.1.0 | ESM (`type: module`) + CJS | `false` | |
| tailwind-merge | 3.7.1 | ESM + CJS | `false` | |
| react-reconciler | 0.33.0 | CJS | not set | |
| whatwg-url-minimum | 0.2.0 | ESM + CJS | not set | |
| kinetrell | 0.1.0-alpha.1 | ESM (`type: module`) | `false` | two copies in the store |
| next | 16.4.6 | CJS | not set | |
| react-dom | 19.3.0 | CJS | not set | |
| react-native-web | 0.21.4 | ESM + CJS | `false` | |
| @rive-app/webgl2 | 2.54.0 | CJS (`main` = `rive.js`) | not set | |
| @rive-app/react-webgl2 | 4.41.0 | CJS | not set | |
| gsap | 3.15.0 | ESM + CJS | `false` | two copies in the store |
| skia-wasm | 0.1.0 | ESM | `false` | |
| semver | 6.3.1 | CJS | not set | two copies in the store |

## Barrel files

Every `index.ts`/`index.tsx` under `apps/` and `packages/` that re-exports. "Local files reachable" follows static `import`/`export ... from` specifiers from the barrel through relative paths, counting every platform variant (`.native`, `.web`, `.ios`, `.android`) that exists, so it is an upper bound on what one import through the barrel can pull in. "Importers" counts files that import the public specifier; for internal barrels it counts files in the same package that import the directory by relative path. Script: `docs/perf/scripts/barrels.mjs`; raw output: `docs/perf/baseline/barrels.tsv`.

| Barrel | Re-export statements (`export *`) | Local files reachable | External specifiers | Public specifier | Importers |
| --- | ---: | ---: | ---: | --- | ---: |
| `packages/ui/index.ts` | 88 (7) | 313 | 38 | `@acme/ui` | 11 |
| `packages/ui/admin/index.ts` | 38 | 149 | 24 | `@acme/ui/admin` | 0 |
| `packages/ui/adaptive-panes/index.tsx` | 2 (1) | 103 | 18 | `@acme/ui/adaptive-panes` | 0 |
| `packages/ui/cards/index.ts` | 6 | 77 | 18 | internal | 1 |
| `packages/ui/charts/index.ts` | 8 | 77 | 14 | internal | 1 |
| `packages/ui/audio/index.ts` | 4 | 58 | 17 | internal | 1 |
| `packages/ui/cards/slider-items/index.ts` | 1 | 49 | 14 | internal | 3 |
| `packages/ui/cursors/index.ts` | 4 | 39 | 12 | internal | 1 |
| `packages/ui/neon/index.ts` | 8 | 38 | 13 | `@acme/ui/neon` | 0 |
| `packages/ui/three/index.ts` | 5 | 36 | 14 | `@acme/ui/three` | 0 |
| `packages/ui/elements/index.ts` | 3 | 35 | 12 | `@acme/ui/elements` | 0 |
| `packages/spatial/index.ts` | 8 | 31 | 25 | `@acme/spatial` | 4 |
| `packages/ui/progress/index.ts` | 6 | 28 | 9 | `@acme/ui/progress` | 0 |
| `packages/ui/skia-wasm/index.ts` | 4 | 27 | 13 | `@acme/ui/skia-wasm` | 1 |
| `packages/ui/text-effects/index.ts` | 5 | 25 | 10 | internal | 1 |
| `packages/ui/gpu/index.ts` | 3 | 23 | 12 | `@acme/ui/gpu` | 0 |
| `packages/app/index.ts` | 9 | 19 | 16 | `@acme/app` | 12 |
| `packages/ui/future/index.ts` | 2 | 14 | 7 | internal | 1 |
| `packages/ui/primitives/index.tsx` | 1 (1) | 11 | 6 | `@acme/ui/primitives` | 0 |
| `packages/camera/index.ts` | 3 | 10 | 5 | `@acme/camera` | 1 |
| `packages/ui/district/index.ts` | 4 | 7 | 1 | internal | 111 |
| `packages/assets/rive/index.ts` | 2 | 4 | 0 | `@acme/assets/rive` | 3 |
| `packages/theme/index.ts` | 2 (1) | 3 | 0 | `@acme/theme` | 35 |
| `packages/assets/index.ts` | 1 | 2 | 0 | `@acme/assets` | 0 |
| `packages/app/providers/safe-area/index.ts` | 1 | 2 | 0 | internal | 1 |
| `apps/mobile/app/index.tsx` | 1 | 1 | 1 | route file | 0 |

The counts include the probe export added in this branch (one extra re-export and one extra file per package root).

## Known-unused probes

Each shared runtime package has `__treeshake-probe.ts` at its root, exported from the package's root entry (`index.ts`) and imported by nothing. Each probe returns a unique literal; four of them also carry one literal in a `Platform.OS === 'ios'` branch and one in a `Platform.OS === 'android'` branch.

| Package | Default literal | iOS literal | Android literal |
| --- | --- | --- | --- |
| `@acme/app` | `TREESHAKE_PROBE_APP_ebbf` | `TREESHAKE_PROBE_APP_IOS_f64c` | `TREESHAKE_PROBE_APP_ANDROID_e9d6` |
| `@acme/camera` | `TREESHAKE_PROBE_CAMERA_d753` | `TREESHAKE_PROBE_CAMERA_IOS_13da` | `TREESHAKE_PROBE_CAMERA_ANDROID_2717` |
| `@acme/spatial` | `TREESHAKE_PROBE_SPATIAL_6583` | `TREESHAKE_PROBE_SPATIAL_IOS_1c63` | `TREESHAKE_PROBE_SPATIAL_ANDROID_103f` |
| `@acme/ui` | `TREESHAKE_PROBE_UI_1c2e` | `TREESHAKE_PROBE_UI_IOS_ac8f` | `TREESHAKE_PROBE_UI_ANDROID_30a0` |
| `@acme/theme` | `TREESHAKE_PROBE_THEME_01a5` | none | none |
| `@acme/assets` | `TREESHAKE_PROBE_ASSETS_bd77` | none | none |

`@acme/theme` and `@acme/assets` have no platform branches. The theme root entry is loaded in Node by `apps/mobile/app.config.ts` and by `node --test` suites, where importing `react-native` fails; `@acme/assets` has no `react-native` dependency. Both are recorded in BLOCKERS.md.

Search: `grep -ao 'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]\{4\}'` over each bundle file (`.js` and `.hbc`; Hermes keeps string literals verbatim in the bytecode string table). Web was searched across every file in `static/` and `server/` of the build output.

"Found" means the literal is in the production bundle, so unused exports were not removed there.

| Package | Web client | Web server | iOS JS | iOS HBC | Android JS | Android HBC | Storybook |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `@acme/app` | absent | absent | **found** (iOS literal) | **found** (iOS literal) | **found** (Android literal) | **found** (Android literal) | absent |
| `@acme/camera` | absent | absent | **found** (iOS) | **found** (iOS) | **found** (Android) | **found** (Android) | absent |
| `@acme/spatial` | absent | absent | **found** (iOS) | **found** (iOS) | **found** (Android) | **found** (Android) | absent |
| `@acme/ui` | absent | absent | **found** (iOS) | **found** (iOS) | **found** (Android) | **found** (Android) | absent |
| `@acme/theme` | absent | absent | **found** | **found** | **found** | **found** | absent |
| `@acme/assets` | absent | absent | absent | absent | absent | absent | absent |

Platform shaking: in every native bundle, the other platform's literal is absent and so is the default literal (once `Platform.OS` is inlined, the minifier drops the unreachable branches). Platform shaking works today; unused-export removal does not.

How to read the absent results:

- Web: none of the probe modules appear in the Turbopack module graph (`grep __treeshake-probe web-analyze-graph.jsonl` returns nothing), so Turbopack dropped them before chunking. `next.config.ts` lists `@acme/ui`, `@acme/app` and `@acme/spatial` under `experimental.optimizePackageImports`; `@acme/camera`, `@acme/theme` and `@acme/assets` are not listed and are also absent.
- `@acme/assets`: no file anywhere imports the `@acme/assets` root (only `@acme/assets/rive`), so its probe is unreachable on every target and its "absent" says nothing about shaking.
- Storybook: stories import components by relative path (for example `./Button`), not through `@acme/ui`, so the barrels are not on the Storybook graph. Its "absent" is not evidence that Vite shook anything.

## Babel and Metro settings

They match on both native platforms. Neither the app nor the packages override the defaults.

- Metro: `apps/mobile/metro.config.js` does not set `transformer.getTransformOptions`. `@expo/metro-config` 58.0.24 sets `experimentalImportSupport: true, inlineRequires: false` (`build/ExpoMetroConfig.js`, lines 459-462). Evaluating the app's final config (after `withUniwindConfig`) and calling `getTransformOptions` returns `{"transform":{"experimentalImportSupport":true,"inlineRequires":false}}`.
- Babel: `apps/mobile/babel.config.js` uses `babel-preset-expo` with no `disableImportExportTransform` option. `@expo/metro-config`'s Babel transformer passes `supportsStaticESM: ... || options.experimentalImportSupport` to Babel (`build/babel-transformer.js`, line 107), and `babel-preset-expo` 58.0.27 sets `disableImportExportTransform = supportsStaticESM ?? false` for native when the option is unset (`build/index.js`, lines 59-66). With `experimentalImportSupport: true`, Babel leaves `import`/`export` for Metro.
- No `@babel/plugin-transform-modules-commonjs` in any Babel config. `packages/ui/babel.config.js` and `packages/app/babel.config.js` are Jest-only (`babel-preset-expo`, no options).

What keeps unused exports in the native bundles is the Expo CLI tree-shaking switch, which is off. `@expo/cli` 58.1.22 reads `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH` and `EXPO_UNSTABLE_TREE_SHAKING`, both defaulting to false (`build/src/utils/env.js`, lines 213-218), and only sets `usedExports` when both are on in production (`build/src/start/server/middleware/metroOptions.js`, lines 95-101). Neither variable is set: no `.env` exists in the repo root or `apps/mobile` (only `.env.example`), and the shell environment for these builds had none. Turning them on is a Phase 3 stop-and-ask item.

Web: Turbopack runs `apps/web/babel.config.js` (`next/babel`), whose preset-env uses `modules: 'auto'` (`next/dist/build/babel/preset.js`, line 137). I did not confirm what caller flags Turbopack passes to Babel; see BLOCKERS.md. The probe result shows unused exports are removed on web either way.

## Commands

Every shell first ran `source /Volumes/QNX/work/uss-env.sh`. `A=/Volumes/QNX/work/artifacts/uss-perf/baseline`.

```sh
# web production build (separate distDir so the served .next is untouched)
cd apps/web
NEXT_DIST_DIR=.next-perf-baseline NEXT_TELEMETRY_DISABLED=1 node scripts/next.mjs build
node docs/perf/scripts/web-sizes.mjs apps/web .next-perf-baseline > $A/web-sizes.json

# web treemap + module graph
NEXT_DIST_DIR=.next-perf-analyze node scripts/next.mjs analyze --output --snapshot baseline
NEXT_DIST_DIR=.next-perf-analyze node scripts/next.mjs analyze export --snapshot baseline --dist-dir .next-perf-analyze > $A/web-analyze-graph.jsonl
python3 -I docs/perf/scripts/web-top.py $A/web-analyze-graph.jsonl

# native production exports (Hermes bytecode, then minified JS), with source maps
cd apps/mobile
npx expo export --platform ios     --source-maps               --output-dir $A/expo-ios-hbc
npx expo export --platform ios     --source-maps --no-bytecode --output-dir $A/expo-ios-js
npx expo export --platform android --source-maps               --output-dir $A/expo-android-hbc
npx expo export --platform android --source-maps --no-bytecode --output-dir $A/expo-android-js

# native treemaps
npx -y source-map-explorer@2.5.3 <bundle>.js <bundle>.js.map --no-border-checks --html > $A/sme-<platform>.html
npx -y source-map-explorer@2.5.3 <bundle>.js <bundle>.js.map --no-border-checks --json > $A/sme-<platform>.json
python3 -I docs/perf/scripts/sme-top.py $A/sme-<platform>.json

# storybook production build
cd apps/storybook && npx storybook build --output-dir $A/storybook-static --quiet

# probes, per bundle file
grep -ao 'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]\{4\}' <file> | sort | uniq -c

# module formats and barrels
node docs/perf/scripts/dep-format.mjs <workspace dir> <package...>
node docs/perf/scripts/barrels.mjs .
```

`next build` rewrote `apps/web/tsconfig.json` to include `.next-perf-baseline/types`; that edit was reverted. After measuring, both `.next-perf-*` directories were moved to `$A/web-next-build` and `$A/web-next-analyze` because `apps/web`'s ESLint config ignores `.next/` but not `.next-*/`.

Gates run on this branch: `pnpm typecheck` (9/9 tasks), `pnpm lint` (9/9 tasks; two existing warnings in `packages/ui/VirtualList.web.tsx` and `packages/ui/form.stories.tsx`), `pnpm test`. Under `pnpm test`, one `@acme/theme` test failed because turbo's env filtering drops `PLAYWRIGHT_BROWSERS_PATH`; run directly, `pnpm --filter @acme/theme test` passed 389/389, `@acme/ui` 225/225, `storybook` 303/303, and `@acme/app` 8/8 and `@acme/camera` 22/22 passed under turbo.

## Phase 2: app imports

Every number in this section comes from the same commands as [Commands](#commands), run by the `import-rewriter` lane on one machine. Before is `main` at the base commit named in each subsection, rebuilt for the comparison; it reproduced the Step 1 tables above byte for byte (web per-route gzip, iOS and Android minified JS and `.hbc`), so the builds are deterministic and a delta of a few bytes is real. Raw outputs: `/Volumes/QNX/work/artifacts/uss-perf/lane-imports/<label>/`.

### PR "perf(app): direct screen subpaths for route files" (D4)

Base `93912cb`. `@acme/app` gains additive subpaths (`./screens/<Screen>`, `./screens/showcase-demos`, and `./providers/safe-area` with `react-native` / `default` conditions); `.` is unchanged. The 12 route and layout files in `apps/mobile/app` and `apps/web/app` import from those subpaths instead of the root barrel.

| Target | Metric | Before | After | Delta |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 12,034,824 | 12,033,844 | -980 |
| iOS | minified JS bytes | 10,817,635 | 10,816,365 | -1,270 |
| Android | Hermes `.hbc` bytes | 12,151,064 | 12,150,152 | -912 |
| Android | minified JS bytes | 10,923,137 | 10,921,863 | -1,274 |
| web, every route | first-load gzip bytes | see Step 1 table | identical | 0 |

What left the native bundles: `packages/app/index.ts` (962 minified bytes in the Step 1 source-map-explorer data, all of it re-export getters) and `packages/app/__treeshake-probe.ts` (79 iOS, 83 Android). Every screen stays, because each is a route. Web did not change because `experimental.optimizePackageImports` already lists `@acme/app`, and Turbopack was rewriting the barrel import to the same modules.

Resolution was checked in every consumer: `next build` (exit 0), `expo export` for iOS and Android with and without bytecode (exit 0), `tsc --noEmit` in `web`, `mobile` and `@acme/app`, and Node's resolver (`require.resolve`) for each subpath with and without `--conditions=react-native`; only `./providers/safe-area` differs (`index.native.ts` vs `index.web.tsx`), as intended.

Probes after this PR: the `@acme/app` literal is gone from both native bundles. Nothing imports the `@acme/app` root any more, so its probe is now unreachable on every target and no longer tests shaking (same situation as `@acme/assets`; see BLOCKERS.md). The other four native probe literals are unchanged.

### PR "perf(ui): per-icon lucide imports on native" (D5)

Base `28941f9` (main after D4; its tree is the one measured as "After" in the D4 table, so those numbers are the "Before" here). `packages/ui/icons.native.tsx` imported `* as L from 'lucide-react-native'`; it now imports each of its 92 icons from `lucide-react-native/icons/<file>`, and the module-scope `icon(...)` wrappers carry `/*#__PURE__*/`.

Path check, in `node_modules` for the installed lucide-react-native 1.81.0: `package.json` `exports` declares `"./icons/*"` with `types` -> `./dist/types/icons/*.d.ts`, `react-native` / `import` / `browser` -> `./dist/esm/icons/*.mjs`, `require` -> `./dist/cjs/icons/*.js`. Each file name was taken from the root entry's own re-export lines (`dist/esm/lucide-react-native.mjs`), which also resolve renamed icons (`BarChart3` -> `chart-column`, `CheckSquare` -> `square-check-big`). All 92 targets exist in both `dist/esm/icons` and `dist/types/icons`.

| Target | Metric | Before | After | Delta |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 12,033,844 | 10,172,432 | -1,861,412 (-15.5%) |
| iOS | `.hbc` gzip | 4,454,713 | 4,113,305 | -341,408 |
| iOS | minified JS bytes | 10,816,365 | 8,626,953 | -2,189,412 (-20.2%) |
| Android | Hermes `.hbc` bytes | 12,150,152 | 10,384,972 | -1,765,180 (-14.5%) |
| Android | `.hbc` gzip | 4,544,648 | 4,205,030 | -339,618 |
| Android | minified JS bytes | 10,921,863 | 8,732,451 | -2,189,412 (-20.0%) |
| web, every route | first-load gzip bytes | see Step 1 table | identical | 0 |

Module count, from the export source maps: before, 2,138 `lucide-react-native` modules per platform (2,123 icon modules, the root entry and 14 helpers); after, 106 (the 92 used icons and the same 14 helpers, no root entry). Web is unchanged because `icons.web.ts` already used named imports from `lucide-react`, which is in Next's built-in `optimizePackageImports` list.

The `/*#__PURE__*/` marks change nothing today: without Expo's tree-shaking flags (D7), Metro keeps every export of a module, so no wrapper is unused in the minifier's view. They let the minifier drop an unused wrapper once unused-export removal is on.

Probes after this PR: unchanged from D4. Platform check (Phase 4): the iOS `.js` and `.hbc` contain only `_IOS_` literals plus the theme default, the Android files only `_ANDROID_` literals plus the theme default; neither carries the other platform's literal.

### PR "chore(lint): ban barrel imports in app code" (D10)

Base `065428d` (main after D5). Lint configuration only: `eslint-plugin-no-barrel-files` 2.3.0 (exact pin in the catalog, dev dependency of `@acme/config`), a shared `packages/config/eslint/barrels.mjs`, and a `no-restricted-imports` entry for the `@acme/app` root in both apps. No file in any bundle graph changed. The rebuild below ran on this branch when its base was `065428d`; the branch was then rebased onto `62dcfc7` (D1, `sideEffects`, which changed web route sizes; see Phase 1) and not rebuilt, since the rebase brought in only that PR's files. Decisions are in `docs/perf/DECISIONS.md`; the import shape is `docs/adr/0002-ui-package-import-shape.md`, whose decision 5 (app code moves to a subpath in the PR that adds it) is what the `@acme/app` root rule enforces.

| Target | Metric | Before (D5 merge) | After | Delta |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 10,172,432 | 10,172,432 | 0 |
| Android | Hermes `.hbc` bytes | 10,384,972 | 10,384,972 | 0 |
| web, every route | first-load gzip bytes | as before | identical | 0 |

The four native bundle files have the same content-hash names before and after (`index-94a4823a…hbc`, `index-cd2a403a…js`, `index-71c3ff0e…hbc`, `index-f991ddb3…js`), and the probe results match D5.

What the rules cover and what fails, shown by adding deliberate violations and running each workspace's own `lint` script (output in the PR):

| Case | Workspace | Rule that fails |
| --- | --- | --- |
| `import { GameScreen } from '@acme/app'` in a page | `web` | `no-restricted-imports` (`FORBID_APP_ROOT_BARREL`) |
| `export { GameScreen as default } from '@acme/app'` in a route | `mobile` | `no-restricted-imports` (`FORBID_APP_ROOT_BARREL`) |
| a new `lib/x/index.ts` re-exporting `./value` | `web` | `no-barrel-files/no-barrel-files` |
| an import through that new barrel | `web` | `no-barrel-files/prefer-source-imports` |
| `import { CardSlider } from './cards'` inside the package | `@acme/ui` | `no-barrel-files/prefer-source-imports` |

Exempt by rule, computed from each workspace at lint time: the files a package's `main` and `exports` name (its public entries), platform fork files and the resolution anchor beside them, and in `apps/mobile` the Expo Router route modules under `app/`. Existing barrel debt in `packages/ui` is listed explicitly; see BLOCKERS.md.

## Phase 1: shared packages

Each Phase 1 PR re-measures with `docs/perf/scripts/measure.sh` (the same `next build` and `expo export` commands as above), then `bundle-report.py` for sizes, probe hits and protected-module string counts, and `bundle-compare.py` for the tables. "Before" is a fresh build of the PR's base commit on the same machine, not the numbers above. Rebuilt here, `93912cb` matched the Step 1 tables byte for byte and `28941f9` matched the Phase 2 D4 "after" numbers byte for byte, so builds are reproducible across lanes. Gzip of the native files differs from the baseline column by 42 or 43 bytes because `bundle-report.py` compresses with Python's `gzip.compress(level 9)` and the baseline used Node's `zlib.gzipSync(level 9)`; compare native gzip only within one table.

Raw output: `/Volumes/QNX/work/artifacts/uss-perf/lane-pkg/<label>/`.

### 1a. `sideEffects` declared (D1)

Measured on base `28941f9` (after the D4 screen-subpath PR). The branch was then merged up with `065428d` (D5, per-icon lucide imports in `icons.native.tsx`), which touches no file this change reads and no web module; the numbers below were not re-taken on `065428d`. `package.json` changes only:

| Package | Before | After | Why |
| --- | --- | --- | --- |
| `@acme/theme` | not set | `["*.css"]` | `theme.css` and `theme-native.css` are imported for effect by the app stylesheets. No `.ts` module runs code on import (`build-css.mjs` and `contrast.mjs` are CLI scripts no bundle imports). |
| `@acme/spatial` | not set | `["./rive/RivePanel.web.tsx"]` | `RuntimeLoader.setWasmUrl` and `setWasmFallbackUrl` run at module scope (lines 20-21). |
| `@acme/camera` | not set | `false` | Module scope only builds Zustand stores, a `lazy()` and an asset `require`; no registration or global write. |
| `@acme/assets` | not set | `false` | Module scope is font and `.riv` asset `require` maps; nothing registers on import. |
| `@acme/app` | `["*.css"]` | `false` | The package has no CSS file, so the old field matched nothing. Module scope builds Zustand stores and kinetrell motion definitions (`defineMotion` is `Object.freeze`; `compileMotion` validates and freezes). |
| `@acme/ui` | `["./rn-globals-shim.ts", "*.css"]` | unchanged | The shim writes `globalThis.__DEV__` and `process.env.EXPO_OS`; 15 files import it for effect. |

How the effects were found: a TypeScript-AST pass over every non-test module in each package that lists module-scope statements other than declarations, imports and exports, plus initialisers that are not literals or functions. Every hit was read. Nothing in the repo imports a workspace package only for its effects (`import '@acme/...'` returns nothing in `apps/` and `packages/`).

Web, client JS first load:

| Route | Gzip before | Gzip after | Change | Raw before | Raw after | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | 231,965 | 231,965 | 0 | 723,296 | 723,296 | 0 |
| `/_not-found` | 184,157 | 184,157 | 0 | 600,322 | 600,322 | 0 |
| `/game` | 338,592 | 306,447 | -32,145 | 1,145,780 | 1,047,391 | -98,389 |
| `/hybrid` | 438,298 | 406,079 | -32,219 | 1,462,832 | 1,364,443 | -98,389 |
| `/immersive` | 328,514 | 231,495 | -97,019 | 1,122,231 | 741,843 | -380,388 |
| `/native` | 230,858 | 230,858 | 0 | 731,960 | 731,960 | 0 |

Before, `/game`, `/hybrid` and `/immersive` shared one 478,785-byte chunk holding both the Rive WebGL2 runtime and the Viro web renderer, because each route imports `@acme/spatial`'s root and the bundler had to keep every module that root reaches. After, `/game` and `/hybrid` (which render `RivePanel`) get a chunk with Rive and no Viro web renderer, and `/immersive` (which renders `SpatialViroExperience`; its Rive surface on web is a `ViroText` placeholder) gets a chunk with the Viro renderer and no Rive runtime. Checked by searching each route's first-load chunks for `RuntimeLoader`, `rive.wasm` and `viro-web`.

Native: no change. Minified JS and `.hbc` bytes are identical to the byte on both platforms (iOS 10,816,365 / 12,033,844; Android 10,921,863 / 12,150,152). The same result held when this change was first measured on `93912cb`. Metro does not read `sideEffects` while Expo's tree-shaking switch is off (see "Babel and Metro settings"). The field is kept for native anyway because it is correct and is what `EXPO_UNSTABLE_TREE_SHAKING` reads once D7 turns it on.

Probes: unchanged on every target. Web client and server: none. iOS and Android JS and HBC: the camera, spatial and ui platform literals and the theme literal, one each, as on the base commit (the app literal left with the D4 PR).

Protected modules, counted in the production output before and after (same count both times unless noted):

| Check | String | Web client | Web server | iOS JS | Android JS |
| --- | --- | ---: | ---: | ---: | ---: |
| `rn-globals-shim.ts` | `EXPO_OS` | 1 | 5 | 1 | 1 |
| `RivePanel.web.tsx` wasm setup | `/rive/rive.wasm` | 1 | 2 | 0 | 0 |
| Worklets | `__workletHash` | 0 | 13 | 1,269 | 1,269 |
| Worklet body (`sticky-header.ts`) | `headerHeight` | 0 | 0 | 5 | 5 |
| Theme CSS | `--color-surface-raised` | 5 | 330 | 4 | 4 |
| Route registration | `./game.tsx` or `/game` | 6, then 4 | 67 | 3 | 3 |
| `registerImmersiveScene` root | `VRQuestScene` | 0 | 0 | 3 | 3 |

The `/game` count on web client fell from 6 to 4: before, the string sat in four chunk files (2 + 2 + 1 + 1), after in three (2 + 1 + 1), because the re-split merged the `/game` page code into the new Rive chunk. `/game` is still a route in `route-bundle-stats.json` and its page code is still in its first-load chunks. This is bundle text only. No release build was run on a device or simulator in this PR.

### 1b. Direct imports inside `packages/ui` (D2)

Measured on base `62dcfc7` (main after 1a). The branch was then merged up with `34030ce` (D10, barrel lint rules), which changes ESLint config and dev dependencies only, so it was not re-measured; this PR also deletes the `district`, `primitives` and `cards/slider-items` entries from `grandfatheredImports` in `packages/ui/eslint.config.mjs`, which lint no longer needs. Inside `packages/ui`, 147 import and re-export statements in 129 files went through three internal barrels; each now names the module that defines the binding:

| Barrel | Statements before | Now imports |
| --- | ---: | --- |
| `district/index.ts` | 120 | `district/districts.ts`, `district/tones.ts`, `district/series.ts`, `district/themes.ts` |
| `primitives/index.tsx` (`export * from '../html'`) | 24 | `html` (`html/index.tsx`, which defines the elements) |
| `cards/slider-items/index.ts` | 3 | `cards/slider-items/CardSliderImageItem.tsx` |

That includes the re-exports in the package root `index.ts` and in `cards/index.ts`, and the `import('./district').ToneClasses` type queries. Files that wrote `../district/index.ts` with an extension (the ones `node --test` loads) now name the leaf with its extension. `district/district.test.ts` still imports `./index.ts`, because it tests the barrel's own surface. Imports of `./html` were already direct and are unchanged; three files that now imported `./html` twice were merged into one statement.

No public export changed: the TypeScript checker lists the same 1,039 export names, with the same declaring file for each, across all 16 `@acme/ui` entries before and after.

Web, client JS first load: identical on every route (gzip `/` 231,965, `/_not-found` 184,157, `/game` 306,447, `/hybrid` 406,079, `/immersive` 231,495, `/native` 230,858). Turbopack already skipped these barrels.

Native:

| Platform | Metric | Before | After | Change |
| --- | --- | ---: | ---: | ---: |
| iOS | Minified JS | 8,626,953 | 8,623,989 | -2,964 |
| iOS | Hermes `.hbc` | 10,172,432 | 10,170,320 | -2,112 |
| Android | Minified JS | 8,732,451 | 8,729,487 | -2,964 |
| Android | Hermes `.hbc` | 10,384,972 | 10,291,780 | -93,192 |

What left: the three barrel modules (`district/index.ts`, `primitives/index.tsx`, `cards/slider-items/index.ts`), on both platforms, from the export source maps; no module was added. Metro keeps every module it reaches, so a barrel on the import path ships even when nothing new comes with it. The Android `.hbc` drop is much larger than the JS drop. It is reproducible (a second `expo export` gave a byte-identical file), `hermesc -dump-bytecode` shows 31 fewer functions and an unchanged string count, and I did not find which section of the bytecode file accounts for the rest; see BLOCKERS.md.

Probes: unchanged (camera, spatial and ui platform literals and the theme literal on native; none on web). Protected-module string counts: identical to 1a on every target.

### 1c. Module-scope `tv()` and `css()` calls marked pure (D6)

Base `ff877fe` (main after 1b). In 77 files of `packages/ui`, every `tv(...)` call (from `tailwind-variants` or `tailwind-variants/config`) and every `css(...)` call (the `html/css` component wrapper) that runs at module load now starts with `/*#__PURE__*/`: 69 `tv` and 71 `css` calls. Calls inside functions, stories and tests were left alone. The outer `bodyFace(...)` and `withBodyText(...)` wrappers around some `css` calls are not marked; they are outside D6.

Why the calls are pure, from the installed sources:

- `tv` (tailwind-variants 4.1.0, `dist/chunk-SRPN2IPX.js` `getTailwindVariants`): resolves options, builds a class resolver whose real resolver is created lazily on first call, and attaches metadata to the returned function. Merge adapters come from a shared default or a `WeakMap`/`Map` cache keyed by config, which memoises but changes nothing a caller can observe. It can throw on an invalid `twMergeConfig`; no call here passes one.
- `css` on web (`html/css.web.tsx`): returns a new component that calls `useCssElement` at render, and sets `displayName` on that new function.
- `css` on native (`html/css.native.tsx`): `withUniwind(Component)` from uniwind 1.14.0 returns a new component (`src/hoc/withUniwind.native.tsx`); store reads and listener subscriptions happen in hooks at render, not at the call. It also sets `displayName` on the new function.

Web, client JS first load:

| Route | Gzip before | Gzip after | Change | Raw before | Raw after | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | 231,965 | 231,944 | -21 | 723,296 | 723,224 | -72 |
| `/_not-found` | 184,157 | 184,136 | -21 | 600,322 | 600,250 | -72 |
| `/game` | 306,447 | 306,426 | -21 | 1,047,391 | 1,047,319 | -72 |
| `/hybrid` | 406,079 | 405,891 | -188 | 1,364,443 | 1,363,692 | -751 |
| `/immersive` | 231,495 | 231,474 | -21 | 741,843 | 741,771 | -72 |
| `/native` | 230,858 | 230,670 | -188 | 731,960 | 731,209 | -751 |

Native: Hermes `.hbc` identical on both platforms (iOS 10,170,320, Android 10,291,780). Minified JS is 4 bytes larger on each (iOS 8,623,993, Android 8,729,491); the first differing byte is a minifier-chosen variable name (`V` before, `B` after) in a re-export getter, not added code. Without Expo's tree-shaking flags Metro keeps every export, so the minifier sees no unused wrapper to drop. The marks stay because they gave a small measured web gain and because they are what lets the minifier drop an unused wrapper once D7 turns on unused-export removal.

Probes: unchanged. Protected-module string counts: identical to 1b on every target.

## Final

Measured on `main` at `5faf3db` (after PRs #9 to #19) with `docs/perf/scripts/measure.sh`, `bundle-report.py`, and `npx storybook build` for Storybook; same machine and commands as the baseline. The working tree was clean apart from the new guard files, which no bundle reads. Raw output: `/Volumes/QNX/work/artifacts/uss-perf/lane-guard/final/`.

### Baseline vs final

Web, first-load client JS per route:

| Route | Gzip baseline | Gzip final | Change | Raw baseline | Raw final | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | 231,965 | 232,043 | +78 | 723,296 | 723,693 | +397 |
| `/_not-found` | 184,157 | 184,235 | +78 | 600,322 | 600,719 | +397 |
| `/game` | 338,592 | 306,525 | -32,067 (-9.5%) | 1,145,780 | 1,047,788 | -97,992 |
| `/hybrid` | 438,298 | 391,193 | -47,105 (-10.7%) | 1,462,832 | 1,319,784 | -143,048 |
| `/immersive` | 328,514 | 231,573 | -96,941 (-29.5%) | 1,122,231 | 742,240 | -379,991 |
| `/native` | 230,858 | 215,896 | -14,962 (-6.5%) | 731,960 | 687,301 | -44,659 |

All JS under `static/chunks`: 26 files, 662,975 gzip at baseline; 25 files, 649,226 gzip final.

Native, `expo export`:

| Platform | Metric | Baseline | Final | Change |
| --- | --- | ---: | ---: | ---: |
| iOS | Hermes `.hbc` bytes | 12,034,824 | 5,100,964 | -6,933,860 (-57.6%) |
| iOS | Minified JS bytes | 10,817,635 | 4,174,532 | -6,643,103 (-61.4%) |
| Android | Hermes `.hbc` bytes | 12,151,064 | 5,278,980 | -6,872,084 (-56.6%) |
| Android | Minified JS bytes | 10,923,137 | 4,327,264 | -6,595,873 (-60.4%) |

Storybook, every `.js` in `storybook-static`, gzip level 9 summed: 2,787,683 baseline, 2,789,081 final (+1,398). No PR targeted Storybook; its stories import components by relative path.

Probes: none in any final bundle (web client, web server, iOS and Android `.js` and `.hbc`). At baseline the camera, spatial, ui and app platform literals and the theme literal were in every native bundle. The other platform's literal is absent from each native bundle, as it was at baseline.

The `/` and `/_not-found` rise of 78 gzip bytes over the baseline, and the gap between the #16 "after" numbers and the final web numbers on `/hybrid` (-14,698) and `/native` (-14,774), are explained under [After #16](#after-16-where-the-web-changes-came-from).

### After #16: where the web changes came from

Bisected on 2026-11-28 with a production `next build` of each merge commit after #16, in a fresh clone with `pnpm install --frozen-lockfile` per commit, then `web-sizes.mjs` for sizes and `next analyze --output` plus `next analyze export` for the module graph. First-load gzip per route:

| Commit | `/` | `/_not-found` | `/game` | `/hybrid` | `/immersive` | `/native` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `6bcf253` (#16) | 231,944 | 184,136 | 306,426 | 405,891 | 231,474 | 230,670 |
| `96b471d` (#17) | 231,944 | 184,136 | 306,426 | 405,891 | 231,474 | 230,670 |
| `70bb580` (#18) | 231,940 | 184,132 | 306,422 | 391,090 | 231,470 | 215,793 |
| `87a8853` (#19) | 232,043 | 184,235 | 306,525 | 391,193 | 231,573 | 215,896 |
| `5faf3db` (#15) | 232,043 | 184,235 | 306,525 | 391,193 | 231,573 | 215,896 |

- **#18 removed a second copy of `react-native-web` from `/hybrid` (-14,801) and `/native` (-14,877).** Before #18, `packages/ui`'s `@expo/html-elements` resolved its `react-native-web` peer to 0.21.2, while the app and everything else used 0.21.4. Every route loads that `@expo/html-elements` variant, but on `/hybrid` and `/native` it also pulled in 46 modules of `react-native-web` 0.21.2 (45,929 bytes in the analyzer; the largest are `createDOMProps`, the `StyleSheet` compiler and the responder system) next to the 0.21.4 copy. #18's `react-native-web: "catalog:"` override put `@expo/html-elements` on 0.21.4, and the duplicate went. All JS under `static/chunks` fell from 26 files and 661,516 gzip bytes to 25 files and 649,123.
- **#19 added 103 gzip bytes (478 raw) to every route.** It changes `packages/ui/adaptive-navigation.ts` (+637 raw) and `packages/ui/use-safe-insets.web.ts` (-176 raw), both in a chunk every route loads. This is the foldable rail-menu feature, not a regression. On the other four routes #18 only swapped `@expo/html-elements` to its 0.21.4 variant, 4 gzip bytes less, so `/` and `/_not-found` end 99 bytes above #16.
- **#17 and #15 changed no web byte**, as their PR bodies said.

Nothing needed was dropped. Comparing the module lists per route with versions stripped from the `.pnpm` paths, #18 removed one module and added none: `react-native-web/dist/modules/warnOnce/index.js`, which exists in 0.21.2 and not in 0.21.4. The protected-string counts from `bundle-report.py` (web client / web server: `EXPO_OS` 1/5, `/rive/rive.wasm` 1/2, `__workletHash` 0/13, `--color-surface-raised` 5/330, route `/game` 4/67, `VRQuestScene` 0/0) are identical on all five commits, and no build has a probe literal. Raw output: `/Volumes/QNX/work/artifacts/uss-perf/lane-leftovers/web-<commit>/`; the per-route module diff is `py/route-diff.py` in the same folder.

### What each PR changed

Numbers are from each PR body (or the section above that the PR wrote) and were not re-derived.

- #10 (D4), direct screen subpaths for route files: iOS `.hbc` -980, Android `.hbc` -912; web unchanged.
- #11 (D1), `sideEffects` declared: web gzip `/game` -32,145, `/hybrid` -32,219, `/immersive` -97,019 (the shared Rive and Viro chunk split per route); native unchanged.
- #12 (D5), per-icon lucide imports on native: iOS `.hbc` -1,861,412 (-15.5%), Android `.hbc` -1,765,180 (-14.5%); 2,138 lucide modules down to 106; web unchanged.
- #13 (D10), barrel lint rules: no bundle change; adds the lint failures the CI guard relies on for barrel imports.
- #14 (D2), direct imports inside `packages/ui`: iOS `.hbc` -2,112, Android `.hbc` -93,192; web unchanged.
- #15 (D7), Expo tree shaking on: measured on `70bb580`, iOS `.hbc` 9,679,804 to 5,100,540 (-47.3%), Android 9,804,448 to 5,278,648 (-46.2%); every native probe literal gone. Also resolves `culori` to its CommonJS build on native, which the shaker had broken.
- #16 (D6), module-scope `tv()`/`css()` marked pure: web gzip -21 on four routes, -188 on `/hybrid` and `/native`; native `.hbc` unchanged at the time (flags were still off).
- #17 (D11), unused dependency declarations removed: no bytes on any target.
- #18, one `react-native-web` so pnpm keeps one `react-viro`: fixes release builds that stopped on the splash screen. Web gzip `/hybrid` -14,801 and `/native` -14,877 (see [After #16](#after-16-where-the-web-changes-came-from)).

  Correction, 2026-11-28: the PR body's `.hbc` sizes (12,118,628 iOS, 12,245,466 Android) are from `expo export` without `--source-maps`, and every other native figure in these docs is with `--source-maps`. The only difference in the `hermesc` call is `-output-source-map` (`@expo/metro-config` 58.0.24, `build/serializer/exportHermes.js`, lines 132-136), and without it the same flags-off JS compiles to about 2.4 MB more bytecode (1.1 MB more with the flags on), so the two kinds of number cannot be compared. Re-measured on `70bb580` with `expo export --clear`, flags off (`EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=0`, `EXPO_UNSTABLE_TREE_SHAKING=0`) and on (both `1`):

  | Platform | Source maps | Flags off | Flags on |
  | --- | --- | ---: | ---: |
  | iOS | with `--source-maps` | 9,716,588 | 5,091,680 |
  | iOS | without (as in the PR body) | 12,118,623 | 6,217,053 |
  | Android | with `--source-maps` | 9,838,124 | 5,269,916 |
  | Android | without (as in the PR body) | 12,245,461 | 6,417,735 |

  The PR body's figures are the flags-off export without source maps, 5 bytes larger on each platform than this run; I did not trace the 5 bytes. With source maps and flags off, `.hbc` fell from 10,170,320 (iOS) and 10,291,780 (Android) after #16 to 9,716,588 and 9,838,124 at `70bb580`: -453,732 and -453,656, the second `react-viro` copy leaving the bundle (#17 measured no native change). Probe literals: flags off, the camera, spatial and ui platform literals and the theme literal on each platform, none from the other platform; flags on, none. Flags on is not a shipped configuration of this commit (#15 turned the flags on later, with the culori fix this commit lacks). Raw output: `/Volumes/QNX/work/artifacts/uss-perf/lane-leftovers/native-70bb580-<off|on>-<platform>[-sm]/`.

## CI guard (Phase 6)

Two jobs in `.github/workflows/ci.yml` run on every pull request and push to `main`, next to the existing `ci` job, which they do not change. `bundle-size-native` builds the native bundles, one runner per platform; `bundle-size` builds web and Storybook, collects the native bundles and runs `docs/perf/scripts/check-budgets.py`:

1. `next build` for `apps/web` (into `.next-size`), then `web-sizes.mjs` for first-load gzip per route.
2. `expo export` per platform, with Hermes bytecode and again with `--no-bytecode`. Hermes runs on the ubuntu runner: `hermes-compiler` 260318099.0.5 ships `linux64-bin/hermesc`, and the first CI run produced `.hbc` files of 5,100,964 (iOS) and 5,278,980 (Android) bytes, the same as the macOS measurement above. The budget is on `.hbc` bytes, as the brief asks. Each export spends 160 to 200 seconds in Metro on a hosted runner. Run one after another in a single job, the four took 6 minutes; started side by side in one job they took 6 minutes 20 seconds, so each platform now has its own runner.
3. `storybook build`, for a gzip total of every emitted `.js` file. It adds about 5 seconds.
4. `check-budgets.py docs/perf/budgets.json`: fails when a size is over budget, when any `TREESHAKE_PROBE_*` literal is in a web client file (`static/`) or in either native bundle (`.hbc` and `.js`), or when a native bundle carries the other platform's literal. The report goes to the job summary and the log, and each failure is also an `::error` annotation.
5. Treemaps: source-map-explorer 2.5.3 over each native JS bundle, `next analyze --output` for web, and `rollup-plugin-visualizer` 7.1.3 for Storybook (`treemaps/storybook.html`, written during the Storybook build when `STORYBOOK_TREEMAP` is set), uploaded with the report as the `bundle-size-<PR number>` artifact (kept 14 days). The visualizer only reads the preview bundle: with and without it, every file under `storybook-static/assets/` is byte-identical. Two Storybook manager addon bundles (`sb-addons/*/manager-bundle.js`, built by Storybook's own esbuild step, which `viteFinal` does not touch) differed by one minifier-chosen variable name between those two builds (2,789,079 and 2,789,080 gzip bytes in total), so the Storybook total can move by a byte from run to run.

Budgets (`docs/perf/budgets.json`) are the final numbers above plus 3%, rounded down:

| Target | Metric | Measured | Budget |
| --- | --- | ---: | ---: |
| web `/` | first-load JS gzip | 232,043 | 239,004 |
| web `/_not-found` | first-load JS gzip | 184,235 | 189,762 |
| web `/game` | first-load JS gzip | 306,525 | 315,720 |
| web `/hybrid` | first-load JS gzip | 391,193 | 402,928 |
| web `/immersive` | first-load JS gzip | 231,573 | 238,520 |
| web `/native` | first-load JS gzip | 215,896 | 222,372 |
| iOS | Hermes `.hbc` bytes | 5,100,964 | 5,253,992 |
| Android | Hermes `.hbc` bytes | 5,278,980 | 5,437,349 |
| Storybook | all JS gzip | 2,789,081 | 2,872,753 |

A route the file does not list is checked against the median route budget (239,004 today), and the report asks for an entry. To reset the budgets after an intended size change, run the job's build steps (or `measure.sh` plus a Storybook build into the same directory) and `python3 -I docs/perf/scripts/make-budgets.py <dir> "<commit and date>" > docs/perf/budgets.json`.

Barrel imports are caught by the existing `ci` job's `turbo lint` (the D10 rules), not by the size job.

### The probe and platform checks fail when they should

Two throwaway draft PRs, closed after their runs and their branches deleted (2026-11-28):

| PR | Change | `bundle-size` run | Errors |
| --- | --- | --- | --- |
| #23 | `testID="TREESHAKE_PROBE_APP_LEAK_0001"` on a `View` inside `ScreenFrame` (`packages/app/screens/parts.tsx`), an export every route uses | [run 46192297433, job 141126881275](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46192297433/job/141126881275), failed | probe literal found in the web client, the iOS bundle and the Android bundle (`.hbc` and `.js` each) |
| #24 | The same `View` gets `testID={leakOs === 'android' ? 'TREESHAKE_PROBE_LEAK_ANDROID_0002' : undefined}`, with `leakOs` read as `[Platform][0].OS` so Metro cannot inline it and drop the branch | [run 46192298546, job 141126644556](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46192298546/job/141126644556), failed | `ios bundle carries the other platform's probe literal(s) TREESHAKE_PROBE_LEAK_ANDROID_0002: Platform.OS branches are not being removed.`, plus the probe-literal errors for web, iOS and Android |

Both runs' `ci`, `bundle-size-native (ios)` and `bundle-size-native (android)` jobs passed; only the check step of `bundle-size` failed. The platform literal also matches the probe pattern, so #24 reports it as a probe hit too; the platform error is the one only #24 produces.
