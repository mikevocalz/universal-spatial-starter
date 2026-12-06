# Third-party notices

The starter's own code is MIT (see `LICENSE`). These files in the repository come from other projects and keep their own licenses.

| What | Where | License | License text |
| --- | --- | --- | --- |
| Archivo and Archivo Expanded fonts | `packages/assets/fonts/Archivo-Variable.*`, `packages/assets/fonts/ArchivoExpanded-Variable.*` | SIL Open Font License 1.1 | `packages/assets/fonts/OFL-archivo.txt` |
| Space Grotesk font, also embedded in `game-hud.riv`, `game-controls.riv` and `pulse-catch.riv` | `packages/assets/fonts/SpaceGrotesk-Variable.*` | SIL Open Font License 1.1 | `packages/assets/fonts/OFL-spacegrotesk.txt` |
| EfficientDet-Lite0 detection model (TensorFlow) | `packages/camera/assets/efficientdet_lite0.bin` | Apache License 2.0 | `packages/camera/assets/LICENSE-APACHE-2.0.txt`; source and checksum in `packages/camera/assets/MODEL.md` |
| ReactVision Viro 3.3.0, mikevocalz fork build | `vendor/reactvision-react-viro-3.3.0-moyo.3.tgz` | MIT | `LICENSE` inside the tarball |
| nitro-canvas-in-Vision 0.0.2-rive.5, Nitro V1 build | `vendor/nitro-canvas-in-Vision-0.0.2-rive.5-nitro-v1.0-7894142.tgz` | MIT (declared in its `package.json`) | none shipped in the tarball |
| Nitro Image 0.15.2 and VisionCamera 5.2.5, Nitro V1 fork builds | `vendor/react-native-nitro-image-*.tgz`, `vendor/react-native-vision-camera-*.tgz` | MIT | `vendor/LICENSE-margelo-camera-image.txt` |
| Viro Web Renderer wasm and its dependencies | `apps/{mobile,web}/public/viro/` | Several, listed per component | `apps/web/public/viro/wasm/THIRD-PARTY-LICENSES.md` |
| NeonBlade-derived UI components and other ports | `packages/ui` | MIT and others, listed per component | `packages/ui/THIRD-PARTY-NOTICES.md` |
| Material Symbols (Outlined, 24 dp), 54 Android vector drawables | `apps/mobile/modules/atelier-navigation/android/src/main/res/drawable/atelier_symbol_*.xml` | Apache License 2.0 | `apps/mobile/modules/atelier-navigation/MATERIAL-SYMBOLS.md` |

The Rive artboards in `packages/assets/rive` were authored for this repository with the Rive CLI and are covered by `LICENSE`. The Rive WebGL2 runtime wasm (MIT) is copied from `@rive-app/webgl2` into `apps/web/public/rive` at install and is not committed.

The skia-wasm module and wasm (MIT, built from Skia and Dawn, both BSD-3-Clause) are copied from `skia-wasm` into `apps/{mobile,storybook,web}/public/skia-wasm/<version>/` at install, with `LICENSE.md` and `THIRD_PARTY_LICENSES.txt` beside them, and are not committed.

npm dependencies are not vendored; each package's license ships with it in `node_modules`.
