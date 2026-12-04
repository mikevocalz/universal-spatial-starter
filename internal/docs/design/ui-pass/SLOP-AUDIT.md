# AI design slop audit

Method: Meng To `audit-ai-design-slop` (`skills/mengto/ui/audit-ai-design-slop/SKILL.md`, vendored at upstream `5521c16`), with the catalog in `skills/mengto/ui/no-ai-design-slop/ARTICLE.md` §6 (imagery, illustration and icons) and the colour and material items. Removal first; no numeric score; nothing judged on whether a tool made it. Later lanes add their own sections per route.

## Motif (W6, lane ui-art)

### Verdict

The Plainsawn family reads as wood, not as a stock line background, when a placement shows the features only a board has: the paired lines of each year (ring boundary and latewood start), the cathedral apex, the knot. It drifts toward the generic "flowing contour lines" background when the dense variants are shrunk to half their width or less, where the pairs merge and the arches lose their apex. The first thing to hold is placement size, not more drawing.

### Checked scope

- The five motifs (`empty`, `not-found`, `divider`, `studio-plus`, `sign-in`), PNGs for both schemes, rendered on kit components in the Storybook story `App/Motif/Plainsawn` (`packages/app/screens/roots/PlainsawnMotif.stories.tsx`), static build, Playwright Chromium 1.65.1 at 1440 wide, reduced motion. Captures: `docs/evidence/ui-pass/visual/w6-art/app-motif-plainsawn--*--{light,dark}.png`.
- The master SVGs and `tooling/build-motif.mjs` (source).
- Browser renders only. No route places the art yet, so no page context was seen.

### Findings

| Priority | Class | Pattern | Evidence | Harm | Remove or fix |
|---|---|---|---|---|---|
| P2 | Slop pattern | Generic abstract line background (ARTICLE §6, "a generic abstract illustration fills the hero because no visual concept was chosen") | `app-motif-plainsawn--dashboard-sign-in--light.png` and `--not-found--light.png`: the 1440 and 1280 px boards drawn 672 px wide (47% and 52%). The latewood pairs close up to single lines and the panel reads as evenly spaced contours, the common landing-page line background. `--studio-plus-card--light.png` (84% of its width) keeps its pairs. At native size (`packages/assets/motif/plainsawn-sign-in-light.png`) the pairs and arches are distinct. | The motif loses the one thing that ties it to ATELIER's catalog and becomes ornament | Place `sign-in`, `studio-plus` and `not-found` at no less than 60% of their CSS width (864, 480 and 768 px); below that, use `empty`, whose wider rings survive the scale. The 60% line is a judgement between the 52% and 84% captures, not a measurement. Written into the slot requests in `docs/evidence/ui-pass/ui-art.md`. |
| P3 | Quality defect | Faint secondary lines after dark | First capture run, since overwritten (soft lines at `stroke-opacity 0.42`): on `nightGround` the latewood-start lines nearly vanished, so dark lost the pairs the light scheme shows | Dark read as a different, plainer drawing | Fixed: soft lines raised to 0.5 in the sketch, masters and PNGs regenerated, recaptured (`--empty-state-illustration--dark.png`). |
| P3 | Slop pattern | Pattern swatch cut off by its box | `--empty-state-illustration--light.png`: the lines stop on the image rectangle's top and bottom edges, so the art reads as a sample tile pasted on the page | Adds a hard edge that means nothing | No change to the art: it is a board and a board has edges. A placement either lets the art run to its container's edge (sign-in panel, Studio+ card, 404 ground) or keeps the empty-state size, where the edge sits on paper with space around it. Noted for the slot lanes. |

Checked and absent:

- Decorative stacking (ARTICLE "blur, glow, gradient, border, shadow and noise stacked on one component"): one colour role, two opacity steps, no glow, gradient, blur, shadow or texture.
- Colour without a role (ARTICLE "several accent colours compete without semantic or brand roles"): the art uses `structure` only. CTA ink and the sage accent stay with the primary action and with selection (`docs/design/ui-pass/ROLE-MAPS.md`).
- Imagery unrelated to the product (ARTICLE §6): the motif is derived from walnut and oak, on 38 of the 50 seed products (`docs/design/ui-pass/MOTIF.md`, "Why wood grain").
- Hand-coded SVG scenery that looks unfinished (ARTICLE §6): the masters are traced from a computed field, 8 to 62 traced lines each, no placeholder shapes.
- Warm cream chosen for generic tastefulness: the art is transparent; the ground is the ink map's paper or night ground.

### Unknowns

- How the art reads beside real content (a 404 heading, the Studio+ price, the Payload sign-in form): no kit slot exists yet for four of the five placements.
- Native rendering through expo-image: not run (no devices before W7).
- The divider's run-out lines at 320 px wide: the story was shot at 1440 only.

The single correction with the largest effect: keep the dense boards at 60% of their width or more.
