# Critique: storefront directions

One critic for the whole job (an independent subagent with `atelier-designer-pro` and `design:design-critique` loaded), briefed with the captures and the source, not with the pick. Scores are the Awwwards criteria, 0 to 10. The jury gate is 8 or more on each.

## Round 1: all three directions

| Direction | Design | Usability | Creativity | Content | Critic's ranking |
| --- | ---: | ---: | ---: | ---: | --- |
| Index | 6 | 6 | 7 | 6 | 1st: "the most 'this product' … builds the store around the fabric decision" |
| Evening | 6 | 5 | 4 | 5 | 2nd: best photography, a hero-plus-cards template; dark-only |
| Plinth | 5 | 5 | 4 | 5 | 3rd: closest to the generated-design cliché (cream ground, display serif, brass) |

The critic's ranking matched the product-decisions pick, made separately (DIRECTIONS.md).

## Round 2: Index

| Criterion | Round 1 | Round 2 | Evidence |
| --- | ---: | ---: | --- |
| Design | 6 | 7 | Three planes on the first screen; the product grid now ends on the page edge |
| Usability | 6 | 6 | Bag chip stays on the thumbnail at 320, readable disabled checkout; price and Add to bag still below the first phone screen |
| Creativity | 7 | 7 | The material thread runs rail, chip on the packshot, chip on the bag line |
| Content | 6 | 6 | Two strings read as internal notes |

Jury gate: **FAIL** (no criterion at 8 yet).

### 15-line store critique, round 2

| # | Line | Result | Note |
| --- | --- | --- | --- |
| 1 | Feeling | PASS | The material stays in view on all three screens |
| 2 | Not a slop face | PASS | One shared feature (a three-across card grid), no rut items |
| 3 | First screen | FAIL | At 320 the rail starts below the first screen |
| 4 | Product page anatomy | FAIL | Lead time and returns missing (no data); Add to bag below two phone screens |
| 5 | Price | FAIL | Typography and server pricing pass; prices are seed values, not Medusa |
| 6 | Typography | PASS | One family, two widths, reason written |
| 7 | Colour and theme | FAIL | No dark palette yet (W1 part 3) |
| 8 | Photography | NOT VERIFIED | Ratios right; the Arc packshot sits on an oak floor, the others on seamless |
| 9 | Swatches | FAIL | No `?material=` in the URL yet; High Contrast not checked |
| 10 | Bento | PASS | None on these routes |
| 11 | Copy | FAIL | Strings in `copy.ts`, not Payload (W5); two strings off |
| 12 | States | FAIL | Empty, loading, error and offline designed in code and the contract, not captured |
| 13 | Device matrix | FAIL | 1440 and 320 only, light only |
| 14 | Web vitals | NOT VERIFIED by the critic | Measured separately: LCP FAIL (simulated), INP and CLS PASS (`docs/evidence/W1/PERF.md`) |
| 15 | Platform truth | NOT VERIFIED | Web renders only |

4 PASS, 8 FAIL, 3 NOT VERIFIED.

## Findings after round 2

| Finding | Disposition |
| --- | --- |
| Band covers the sofa base at 1440; at 320 the overlap does not read | Fixed after round 2: the band is inset (`mx-4`), raised on compact, and overlaps 64–80pt instead of 112–160 |
| Caption squeezed to five lines at 320 by right padding | Fixed: the caption sits below the chip at full measure |
| `swatchNote` and `checkoutNote` read as internal notes | Fixed: "<cloth> sample. The photos show another cloth; your piece is made in the one you choose." and "Checkout opens with payments. Your pieces stay here for this visit." |
| Dark theme, all matrix rows | W1 part 3 (tokens) and the device pass |
| Lead time, returns, Medusa prices, Payload copy | Waiting on data: Medusa (M-workstreams) and W5; not invented here |
| `?material=` in the URL; sticky bag total at 320; price above the fold on the compact product page | M5, when these screens leave labs |
| "Add to bag" names neither the piece nor the cloth | Kept: the material row and the "Added to your bag" line name both, and one verb across the store keeps the action predictable |
| Widows ("US.", "code") | Not fixed: they depend on the final copy W5 seeds |

Round 3 was not scored. The fixes above were captured again and checked by eye only.
