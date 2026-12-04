# skia-wasm (Skia Graphite on WebGPU)

The web build draws the Immersive route's idle orbit stage with [skia-wasm](https://github.com/wcandillon/skia-wasm): Skia's Graphite renderer compiled to WebAssembly, drawing on the page's `GPUDevice`. Every other Skia drawing in the starter, the React Native Skia components included, stays on CanvasKit (`canvaskit-wasm`, through `react-native-skia`) until skia-wasm matches it.

## Status

skia-wasm is experimental. It is an independent project, not an official Skia package, and it is at 0.x: any minor release can change the API. Treat this integration as a working example, not a stable foundation.

### 0.2.0 upgrade

The [0.2.0 release](https://github.com/wcandillon/skia-wasm/releases/tag/v0.2.0) links Skia with storage buffers and immediates. The intervening 0.1.1 release adds declarations for the Emscripten factory. The upstream tag retains the standalone package entry, module and WASM exports; the adapter keeps its existing device-ownership and fallback contract. The workspace grants a minimum-release-age exception to `skia-wasm@0.2.0` only. Other packages and future Skia versions still follow the normal policy. The upgrade verified the registry integrity, reproducible lockfile and frozen install.

Previously documented 0.1.0 limitations (recheck before claiming new capabilities):

- **No React integration.** The API is imperative, in the style of CanvasKit. `SkiaWasmCanvas` in `@acme/ui/skia-wasm` is the starter's own adapter.
- **No React Native Skia compatibility.** `<Canvas>`, `<Path>` and the rest of `react-native-skia` do not run on it. Scenes are plain functions that draw on a skia-wasm `Canvas`.
- **No SVG documents and no Skottie.** Both are in Skia's archives but not exposed by 0.1.0. Vertices, atlases and paragraph font fallback are missing too.
- **No system fonts.** Typefaces load from bytes.
- **WebGPU only.** It needs a browser with WebGPU and a page served over HTTPS or localhost. It never runs on native.

## Where it runs

| Target | Renderer |
|---|---|
| Web, WebGPU available | skia-wasm |
| Web, no WebGPU, no adapter, or init/draw failure | The view-drawn fallback, with the reason reported |
| iOS, Android, Quest, PICO, Vision Pro | The view-drawn fallback |

`SkiaWasmCanvas` reports what it did through `onStatusChange`: `running` (with whether it owns its device), or `fallback` with a reason (`no-webgpu`, `no-adapter`, `init-failed`, `draw-failed`, `device-lost` or `native`). It never shows an empty canvas as if it had drawn.

## The adapter

`packages/ui/skia-wasm/`:

- `runtime.ts` loads skia-wasm on the client, initialises it on a device, binds it to a canvas, resizes the surface and disposes of it. It is free of React and tested in `runtime.test.ts`.
- `SkiaWasmCanvas.web.tsx` is the React component. `SkiaWasmCanvas.tsx` is the native one, which renders the fallback.
- `orbit-scene.ts` is the Immersive orbit scene.

Device ownership is explicit:

- `device="own"` (the default) requests a device for this canvas and destroys it on unmount.
- `device="shared"` borrows the app's TypeGPU device from `gpuStore`, the one three.js and TypeGPU scenes use, and never destroys it.

Lifecycle:

- Nothing loads during server rendering. The library and its versioned wasm load after mount, on first use.
- The surface follows the laid-out size and the screen's pixel ratio. The ratio is capped by `maxPixelRatio` (default 2) and by the device's largest texture. A change of monitor or page zoom resizes it.
- A lost device rebuilds the scene once. A second loss shows the fallback.
- Unmounting frees the scene's paints, unconfigures the canvas and, for an owned device, destroys it.

## Assets

`tooling/copy-skia-web-assets.mjs` runs on `postinstall`. It copies `index.js`, `skia-wasm.js` and `skia-wasm.wasm` from the installed package into `apps/{web,storybook,mobile}/public/skia-wasm/<version>/`, together with `LICENSE.md` and `THIRD_PARTY_LICENSES.txt` (Skia and Dawn). It removes any other version's folder, so a page never pairs a new library with an old module. The folders are generated and git-ignored.

The browser imports `index.js` directly from that versioned public directory (using Metro, Webpack, Turbopack and Vite ignore comments), so the upstream library's variable Emscripten import never enters the bundler. Expo web exports must contain all three files unchanged. The same loader serves Next and Storybook; no native runtime import is introduced.

## Version policy

- `skia-wasm` is pinned to an exact version in the pnpm catalog (`pnpm-workspace.yaml`). It never uses a range or a tag.
- `SKIA_WASM_VERSION` in `packages/ui/skia-wasm/runtime.ts` names the asset folder. `runtime.test.ts` fails when it differs from the installed package.
- To upgrade:
  1. Read the release notes for API changes.
  2. Bump the catalog pin and `SKIA_WASM_VERSION` together.
  3. Run `pnpm install`.
  4. Rebuild the web app and check `/immersive` in a WebGPU browser and in one without WebGPU.
- Move a CanvasKit-backed component to skia-wasm only after it renders the same in both. CanvasKit remains the web renderer for `react-native-skia`.

## Verified on 0.2.0

- [Expo web export on Chromium](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46705053976) rendered 138 Skia orbit pixels with software WebGPU and served all three 0.2.0 runtime assets successfully.
- The same test disabled WebGPU and rendered the fallback without requesting any Skia assets.
- On macOS, `CI=true node tooling/test-skia-expo-web.mjs` (headed Chromium 159 with the SwiftShader flags) gave the same result: 138 orbit pixels and HTTP 200 for the three `/skia-wasm/0.2.0/` assets.
- Without `CI=true`, headless Chromium on a macOS machine with no Metal adapter falls back to SwiftShader, and the device is lost on the first frame ("A valid external Instance reference no longer exists"). The 0.1.0 runtime files fail the same way in that browser, so the cause is the browser setup, not this upgrade.
- Physical GPUs and other browsers were not retested for 0.2.0.

## Earlier 0.1.0 evidence

- Chromium headless shell 159 on macOS (Apple Metal-3 adapter): the orbit draws on WebGPU at a 2× device pixel ratio.
- With `navigator.gpu` removed, the view-drawn orbit shows instead.
- Not tested: other GPUs, Firefox and Safari WebGPU, mobile browsers, and device-loss recovery on real hardware.
