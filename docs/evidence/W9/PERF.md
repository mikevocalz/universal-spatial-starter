# W9 performance

## Build gates

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck and lint | `npx turbo typecheck lint` (payload, app, ui, spatial, commerce, web, mobile) | PASS, final code, local |
| Web production build | `NEXT_DIST_DIR=.next-size node scripts/next.mjs build` in `apps/web` | PASS (exit 0), final code, local; CI `bundle-size` job on `ca0fc0b` built it too |
| `expo export` iOS and Android | `npx expo export --platform ios|android` in `apps/mobile`, with CI's `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1 EXPO_UNSTABLE_TREE_SHAKING=1` | PASS (exit 0) both, final code, local; CI `bundle-size-native (ios)` and `(android)` PASS on `ca0fc0b` |

## Bundle budgets

CI run [46356355903](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46356355903) on `ca0fc0b` failed the budget guard on 18 targets. After merging main (#84, #85), run [46358928313](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46358928313) left only iOS Hermes 84 B over (#85's `InboxError` change), and both Hermes budgets were set to that run's numbers. `docs/perf/budgets.json` now carries CI's own numbers for each (the `basis` entry says why):

| Target | Before | CI measured | Cause |
| --- | ---: | ---: | --- |
| web /products/[slug]/configure | 234,787 | 272,519 | The route now mounts `MembershipProvider` (Better Auth and entitlements clients) so the lighting and high-resolution gates can read Studio+; lighting controls; design-sheet export |
| web /showroom/[slug] | 223,740 | 248,130 | `PremiumGate` and the entitlements client for premium presentations; the presentation fetch |
| web /spaces/[id] | 355,424 | 361,625 | Room lighting controls, the floor-plan light, the plan export |
| web /showroom, /spaces | 218,030; 312,222 | 218,979; 313,025 | Shared showroom and spaces modules |
| ten other web routes | | +312 B each | Shared-chunk growth |
| ios Hermes | 8,719,084 | 8,754,676 (after merging main) | Lighting model and controls, export client and panel, expo-file-system's `File` and `Directory` in shared app code |
| android Hermes | 9,003,948 | 9,039,908 (after merging main) | Same |

The web routes above load the configurator's three.js scene and CanvasKit only as before: lighting adds no new 3D or raster dependency to any client bundle. `canvaskit-wasm` 0.42.0 is server-only (`serverExternalPackages`).

## Export rendering

Measured once on an M-series Mac from Node (`node /Volumes/QNX/tmp/w9-render.ts`, warm CanvasKit):

| Sheet | Size | Time | PNG |
| --- | --- | ---: | ---: |
| Room plan, standard | 1600 × 1067 | 92 ms | 57 KB |
| Room plan, high | 4800 × 3200 | 492 ms | 208 KB |
| Piece sheet, standard (no images) | 1600 × 1067 | not timed | 36 KB |

The first export in a process also loads CanvasKit (7 MB wasm) and the font; that cold start was not measured. Renders are synchronous, so `exports/limits.ts` caps them at two at a time per process.

## Runtime (not measured)

Frame time of the configurator with lighting on (WebGPU and WebGL2), the Skia floor plan with shadows during a drag, and the Viro product stage with the lighting store: NOT VERIFIED, no devices in this lane (HANDOFF-TESTS.md).
