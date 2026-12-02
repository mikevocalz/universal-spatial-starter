# Plainsawn: ATELIER's motif family

UI pass W6, lane `ui-art` (D1). Skill: Anthropic `algorithmic-art` (`skills/anthropic/algorithmic-art/SKILL.md`, upstream `6e83444`), loaded through the Skill tool and read from the vendored copy; its `templates/viewer.html` was read at the pinned upstream URL in `skills/anthropic/SOURCE.md` and used as the starting point for the authoring viewer, outside the repo.

Files: `packages/assets/motif/` (exports in `packages/assets/motif/index.ts`, `@acme/assets/motif`). Provenance: `docs/SOURCE_PROVENANCE.md`, "Plainsawn motif".

## Why wood grain

The spec offers grain, weave or contour, derived from the catalog's materials. In `packages/assets/seed/products.json` (50 products), 24 offer walnut or natural oak as a material option, and 38 carry wood either as an option or in their construction (`designNote` names oak, walnut, ash, timber or wood). The seven upholstery and leather materials are on 25 products, travertine on 10. Wood is on the most pieces, and it is also the one material whose pattern has a cause a buyer can see: a ring is a year. Decision recorded in `docs/evidence/ui-pass/DECISIONS.md`.

## The philosophy

A log is a stack of annual cones. A board is a plane through that stack. What a buyer calls grain is the set of lines where the plane crosses each year's latewood. Plainsawn builds the log first and draws the board second: one ring-width series per seed, grown with the year-to-year memory real trees have (a good summer tends to follow a good summer), wider juvenile rings near the pith, a trunk that was never quite round, and a slow waviness along its length. Then it saws. Saw shallow to the pith and the rings open into the nested arches cabinetmakers call cathedral figure; saw across them and they run as near-parallel lines that drift out at the edges; let a branch pass through and the rings part around it and show the branch's own small rings.

Nothing in a drawing is noise for its own sake. Every line is the boundary of one year's growth, and the faint line beside it is where that year's latewood began, so the spacing of the pairs is the tree's weather. Two seeds give two trees. The same seed always gives the same board.

The interface stays neutral (tasteskill, `references/system.md` "Colour"; the ink map in `docs/design/ui-pass/ROLE-MAPS.md`), so the motif is drawn in one colour role, `structure`, the grey the kit already uses for rules that carry meaning. It never takes the CTA ink or the sage accent, which belong to the primary action and to selection.

## The algorithm

Board coordinates `(u, v)` are the image's x and y in px. For the cathedral cuts (`flat`, `knot`), the board plane sits at distance `pith` from the tree's axis at `u = apexU · w` and leans away from it with slope `tilt`:

```
x = pith + (u − apexU·w) · tilt          y = v − centreV·h          z = u
r = hypot(x, y) · (1 + ecc · (noise(1.3 + cos θ · 0.8, 2.1 + sin θ · 0.8, z · 0.0021) − 0.5))
    + wave · 2 · (noise(z · 0.006, θ · 1.7 + 7.3) − 0.5)                 θ = atan2(y, x)
age(u, v) = ringIndex(r + taper · z · ringWidth)
```

For the `rift` cut: `r = 240 + (v − h/2) + runout · u · h + wave · 2 · (noise(u · 0.0016, 3.7) − 0.5)`.

For the `knot` cut the branch pulls the stem's rings toward it: `age −= pull · exp(−(q / reach)²)` with `q = hypot((u − knot.u·w) / ru, (v − knot.v·h) / rv)`; stem lines inside `q ≤ 1.08` are cut, and the branch draws `rings` noise-nudged ellipses of its own.

Ring widths (`growRings`), with p5's seeded `randomGaussian`:

```js
let g = 0;
for (let k = 0; k < years; k++) {
  g = 0.62 * g + 0.28 * randomGaussian();           // AR(1): growth remembers last year
  const juvenile = 1 + 0.9 * Math.exp(-k / 7);       // wide rings near the pith
  S.push(S[k] + ringWidth * juvenile * Math.exp(g)); // cumulative radius of each ring
  LF.push(clamp(latewood + 0.07 * randomGaussian(), 0.16, 0.48)); // latewood share of ring k
}
// ringIndex(R) = k + (R − S[k]) / (S[k+1] − S[k]) for S[k] ≤ R < S[k+1]
```

The age field is sampled on a 3 px grid and traced with marching squares (saddles resolved by the cell's centre value), joined into polylines by shared cell edges, smoothed with three passes of Chaikin corner cutting and simplified with Douglas-Peucker at 0.12 px. Integer ages give the ring boundaries (strong lines); `k − LF[k−1]` gives the start of each latewood band (soft lines). `randomSeed(seed)` and `noiseSeed(seed)` run before anything else, so a seed is a board.

## The family

| Motif | Placement | Size (CSS px) | Cut | Seed | ringWidth | years | pith | tilt | apexU | centreV | ecc | wave | taper | latewood | extra |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `empty` | empty states | 640 × 400 | flat | 1903 | 15 | 60 | 200 | 0.16 | 0.70 | 0.56 | 0.22 | 5 | 0.012 | 0.32 | |
| `not-found` | the 404 | 1280 × 720 | knot | 2711 | 22 | 70 | 330 | 0.13 | 0.78 | 0.50 | 0.20 | 7 | 0.010 | 0.30 | knot u 0.36, v 0.42, ru 54, rv 24, rings 5, pull 2.4, reach 3.6 |
| `divider` | section dividers | 1440 × 40 | rift | 4417 | 9 | 60 | | | | | 0 | 4 | 0 | 0.38 | runout 0.0003 |
| `studio-plus` | the Studio+ card | 800 × 500 | flat | 3109 | 15 | 70 | 200 | 0.20 | 0.62 | 0.30 | 0.22 | 4 | 0.012 | 0.34 | |
| `sign-in` | dashboard sign-in | 1440 × 900 | flat | 5501 | 26 | 70 | 420 | 0.12 | 0.74 | 0.48 | 0.20 | 8 | 0.008 | 0.30 | |

Strokes: ring boundaries `stroke-opacity 0.9`, width 1; latewood starts `stroke-opacity 0.5`, width 0.75; knot rings as ring boundaries. The masters keep `vector-effect="non-scaling-stroke"` so an inline drawing stays a hairline at any size.

## Files and how they are made

| Step | Where | Output |
|---|---|---|
| 1. Author | p5.js 1.7.0 (npm, in a scratch directory outside the repo), the algorithm above in `plainsawn.js` inside a viewer built from the skill's `templates/viewer.html` (seed controls, one slider per parameter), run headless in Playwright Chromium 1.65.1 | five colour-free master SVGs, plus preview PNGs that stay outside the repo |
| 2. Commit the masters | `packages/assets/motif/plainsawn-<name>.svg` | `stroke="currentColor"`, no colour value, no `rect`, `aria-hidden="true"` |
| 3. Paint per scheme | `node tooling/build-motif.mjs` (sharp from `apps/web`, tokens from `packages/theme/tokens.ts`) | `plainsawn-<name>-light.png`, `-dark.png` at 2x, transparent, painted with `semantic.structure`; `build.json` holds the master hashes and a hash of the role values |
| 4. Guard | `packages/assets/motif/motif.test.ts` (`pnpm --filter @acme/assets test`) | fails if a master carries a colour value or a `rect`, if a PNG is older than its master or the tokens, if a file lacks a provenance row, or if any package manifest names `p5` |

No p5 runtime and no HTML file is in the repo or any bundle. The authoring sketch is not committed (lane scope: exports plus seeds and parameters); the formulas and the ring-growth code above, with the seeds and the table, are what regenerates the family. The sketch used for the committed masters had sha256 `1f06d869…8dad249d`.

## Using it

`MOTIF[name]` gives `{ light, dark, width, height }`. A screen picks the PNG for its scheme; the transparent ground lets the surface under it show. The art is decorative: empty `alt`, no accessible name, nothing that a screen reader should announce. It never sits behind a product photograph or under body copy narrower than the art.

The only kit component with an art slot today is `EmptyState` (`illustration`). The other four placements have no slot yet; `docs/evidence/ui-pass/ui-art.md` lists what each needs from the surfaces, web and dashboard lanes. Browser renders of all five, light and dark: `docs/evidence/ui-pass/visual/w6-art/`.
