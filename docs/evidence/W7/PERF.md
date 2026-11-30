# W7 performance

Nothing here was measured on a device. Budgets come from `viroreact-device-quality-profiles`; the gate is 60 fps (master prompt v2, W7).

| Surface | Budget | What the code does to stay inside it | Status |
| --- | --- | --- | --- |
| AR placement, iOS ARKit | 60 fps, ~150K–250K tris, 1 shadow caster | One ambient and one directional light, no shadow casters, one model; the scene re-renders only on tracking-state or placement changes (zustand selectors) | NOT VERIFIED |
| AR placement, Android ARCore | 30–60 fps, ~100K–200K tris | Same scene; models over the budget are a catalog fix (the W5 model console reports triangles) | NOT VERIFIED |
| AR measure | 60 fps | `onCameraARHitTest` runs every frame; the measure store drops aim changes under 5 mm, so React renders only when the reticle actually moves | NOT VERIFIED |
| Showroom immersive, Quest 2 floor | 72 fps, ~350K–500K tris | Up to 12 pieces, but the arc keeps only what fits in ±50°; no shadows, two lights. A room whose pieces together pass ~500K tris needs fewer pieces | NOT VERIFIED |
| Configurator | 60 fps on web | `ThreeCanvas` runs its loop only on screen and without reduced motion; pixel ratio capped at 2; swatch textures cached per URL; no post-processing. Web only: on phones the screen shows the Viro viewer (below) | NOT VERIFIED |
| Floor plan | 60 fps drag with 60 pieces | The grid is one path; a drag updates one per-instance store and re-renders the canvas, nothing else on the screen. If a profile shows the drag dropping frames, move the dragged offset to a Reanimated shared value read by the Skia `Group` transform | NOT VERIFIED |


Commands for the measurements are in [HANDOFF-TESTS.md](HANDOFF-TESTS.md), section "Performance".

## Bundle sizes (measured)

The first CI run (`bundle-size`, run 46339986614) failed two ways, and both were acted on.

**Native Hermes bytecode was +2.6 MB** (iOS 10,245,300 and Android 10,520,596 bytes, against budgets set before #79). The cause was three.js: with Metro's tree shaking, main never shipped `ThreeCanvas`, and the configurator pulled `three/webgpu` and `GLTFLoader` into both bundles. The configurator's canvas is now split by platform (`packages/app/configurator/ConfiguratorCanvas.web.tsx` / `.native.tsx`). Phones get the Viro viewer they already carry, plus AR. Measured after the change on macOS, `expo export --source-maps`: iOS 8,082,604 bytes against the 8,166,523 budget. Android: 8,366,068 bytes against the 8,450,968 budget.

**Web first load** for the W7 routes, measured on macOS with `docs/perf/scripts/web-sizes.mjs` after merging #75 (gzip, first-load JS):

| Route | Before W7 | W7 | Route-only part |
| --- | --- | --- | --- |
| `/spaces` | 188,165 (empty placeholder) | 310,942 | 174,091 |
| `/spaces/[id]` | new | 354,201 | 217,350 |
| `/showroom` | 188,139 (empty placeholder) | 216,804 | 79,953 |
| `/showroom/[slug]` | new | 222,519 | 85,668 |
| `/products/[slug]/configure` | new | 230,846 | 93,995 |

`/spaces` grows because it reads the session: it carries the same Better Auth client the `/account` routes do (`/account` is 261,752), plus the Studio+ gate. The editor adds the kit's form controls (TextField, Textarea, Select, Switch, ConfirmDestructive). three.js, Skia (CanvasKit) and the Viro renderer stay lazy chunks and are not in these numbers. `docs/perf/budgets.json` takes these values plus its usual 3%, with the reason in its `basis`. Splitting the editor's form controls into a lazy chunk would cut `/spaces/[id]`. That is open work and NOT VERIFIED.
