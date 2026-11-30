# W7 performance

Nothing here was measured on a device. Budgets come from `viroreact-device-quality-profiles`; the gate is 60 fps (master prompt v2, W7).

| Surface | Budget | What the code does to stay inside it | Status |
| --- | --- | --- | --- |
| AR placement, iOS ARKit | 60 fps, ~150K–250K tris, 1 shadow caster | One ambient and one directional light, no shadow casters, one model; the scene re-renders only on tracking-state or placement changes (zustand selectors) | NOT VERIFIED |
| AR placement, Android ARCore | 30–60 fps, ~100K–200K tris | Same scene; models over the budget are a catalog fix (the W5 model console reports triangles) | NOT VERIFIED |
| AR measure | 60 fps | `onCameraARHitTest` runs every frame; the measure store drops aim changes under 5 mm, so React renders only when the reticle actually moves | NOT VERIFIED |
| Showroom immersive, Quest 2 floor | 72 fps, ~350K–500K tris | Up to 12 pieces, but the arc keeps only what fits in ±50°; no shadows, two lights. A room whose pieces together pass ~500K tris needs fewer pieces | NOT VERIFIED |
| Configurator | 60 fps on web and WebGPU phones | `ThreeCanvas` runs its loop only on screen and without reduced motion; pixel ratio capped at 2; swatch textures cached per URL; no post-processing | NOT VERIFIED |
| Floor plan | 60 fps drag with 60 pieces | The grid is one path; a drag updates one per-instance store and re-renders the canvas, nothing else on the screen. If a profile shows the drag dropping frames, move the dragged offset to a Reanimated shared value read by the Skia `Group` transform | NOT VERIFIED |
| Web first load | `docs/perf/budgets.json` | three, Skia and Viro all load on demand (`ThreeCanvas` `load`, `SkiaWebGate`, the lazy `ModelStage`), so the new routes add no shared first-load JS | NOT VERIFIED (bundle-size CI job reports it) |

Commands for the measurements are in [HANDOFF-TESTS.md](HANDOFF-TESTS.md), section "Performance".
