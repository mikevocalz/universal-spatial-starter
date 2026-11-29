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

## Jury-gate pass (after round 2)

Every finding that cost points, and what changed. Captures: `docs/evidence/W1/directions/` (`tooling/shoot-directions.mjs`); keyboard: `tooling/verify-storefront-keyboard.mjs`. Not yet re-scored; the next critic round reads these captures.

| Finding | Change | Where |
| --- | --- | --- |
| Usability: price and Add to bag below two phone screens | A buy bar sticky to the viewport bottom on compact carries the chosen swatch and its name, the price and Add to bag from the first screen; the confirmation names the piece and cloth. Material rows 48pt; Dimensions (1,043), View in your room (1,105) and Delivery (1,271) all start inside 1,280 CSS px at 320 × 640 | `IndexProduct.tsx:IndexProduct`; `index-product-first-{320x640,390x844}.png` |
| Usability: bag total out of reach at 320 | Subtotal bar sticky to the viewport bottom on compact, linking to the summary | `IndexBag.tsx:IndexBag`; `index-bag-web-320.png` |
| First screen at 320: rail below the fold | Compact hero 1:1 (was 4:5); the band keeps crossing the photo; the body line moves after the rail on compact. Room, headline and the first two tiles sit inside 320 × 640 (tiles end at 629) | `IndexHome.tsx:IndexHome`; `index-home-first-320x640.png` |
| Swatches: no `?material=`, High Contrast unchecked | `?material=` on home and product, read on mount, written with `replaceState`; the home filter carries into card links; forced-colours borders on the chosen tile and row | `material-param.ts`, `choice.ts:useProductChoice`, `index-parts.tsx:chosenBorder`; `index-*-forced-colors-*.png`, `index-product-from-home-*.png` |
| Accessibility issues 1 and 2 | Roving tabindex with arrows, Home and End; bag link named on the anchor | `parts.tsx:radioKeyDown`, `parts.tsx:BagLink`; ACCESSIBILITY.md "Fixes" |
| States not captured | Loading, empty, error, offline, not-found reachable through real code paths and captured per screen; out of stock designed in STORE-CONTRACT.md §7 and not built (no inventory data) | `parts.tsx:useBagQuote`, `online.ts`, `products/[slug]/not-found.tsx`; `index-*-{loading,empty,error,offline,not-found}-*.png` |
| Content 6: strings off | Copy pass recorded in COPY.md "Changed in the W1 jury-gate pass" | `storefront/copy/*.ts` |
| Signature (creativity 7) | Product chip crossfades through Kinetrell `SwatchCrossfade`, loaded after hydration; home choice narrows the grid, counts it, crosses each packshot with the chosen chip and outlines it in each card's tile strip; bag lines reopen the product on their cloth | `swatch-chip.tsx:SwatchChip`, `index-card.tsx:IndexCard`; `index-home-material-*.png` |
| Widows | Strings rewritten; "US." and "code" no longer end their paragraphs at 1440 or 320 in the new captures | COPY.md |

Still open, and why:

| Item | Why |
| --- | --- |
| Lead time per material, returns, Medusa prices, Payload copy | No data yet (Medusa, W5). Not invented |
| Arc packshot on an oak floor while the others sit on seamless | The pack has one photographed finish per product; a reshoot is an asset-pack change |
| Native device rows, VoiceOver and TalkBack | Devices last (owner's rule) |

## Round 2 of the jury gate: scores and fixes

The critic scored the first jury-gate captures design 6, usability 7, creativity 6, content 7. What changed for each ask:

| Ask | Change | Where |
| --- | --- | --- |
| Bag as the last page of the sample book | Line chip 80pt (compact) to 96pt, named, crossing the packshot's lower edge; packshot on a mat. Empty bag shows the ten material tiles, each opening home filtered to it. Stale line totals marked "Last confirmed"; a line holding more than one shows "$3,495 each" | `IndexBag.tsx:IndexBag`; `index-bag-*`, `index-bag-empty-*`, `index-bag-error-*` |
| Sage has one job | `cta` only fills the primary action. The chosen ring on rail tiles, product rows and card strips is ink (`text`); "Show every piece" is ink. Forced colours: `ButtonText` border on filled actions and rail tiles | `index-parts.tsx:chosenBorder`, `action` |
| Home below the grid | Delivery section uses the dining room (`collection-dining-hero`), with the heading and body on its upper-left wall from `lg` on a travertine wash, ink at 10.5:1 minimum on the real pixels; a raised band below `lg`; Canvas band in forced colours. Walnut Line module is the Form Lounge Chair lifestyle 3:2; the Travertine Studio module is the Terra lifestyle 3:2. B1 heading "The collections, in their rooms". Card material strips are one continuous strip with a count, inside the card's one link | `IndexHome.tsx`, `index-card.tsx:IndexCard`; `docs/evidence/W1/CAPTION-CONTRAST.md` |
| Filtered home leaves an empty column; page below should answer the choice | With fewer than three matches the row closes with the material at 4:5 (8:5 across two columns), "Sage wool, up close", "2 pieces are made in it." B1's dominant module follows the choice to a room photographed in that material (ivory bouclé, cognac leather, travertine) or to the material up close; no new images, no `seed/media` | `IndexHome.tsx:EditorialB1`; `index-home-material-*` |
| Product page at 1440 × 900 | Column sized so the 4:5 packshot, the chip and its name fit the first screen; caption floats on the photo's lower-left on a solid band from `md`; design note under the price; chip carries the material's name; room photo captioned with its material | `IndexProduct.tsx:IndexProduct`; `index-product-first-1440x900.png` |
| Dark packshots unframed | Packshots in the grid, on the product page and on bag lines sit on a mat: raised panel, hairline edge, fixed inset (8pt; 4pt on bag lines) | `index-parts.tsx:mat` |
| Bag first screen has no subject | The first line's packshot and its large named chip | `index-bag-desktop-1440*.png`, `index-bag-web-320*.png` |
| Strings | Four rewrites plus the wordmark moved into `brandCopy`; COPY.md "Changed in round 2" | `storefront/copy/*.ts` |
| Evidence | Device rows (foldable folded 360 × 800, foldable open 720 × 800, tablet 820 × 1180) for all three screens in both themes; `matrix.mjs` on all three routes (no FAIL, one warn); computed-type report (Archivo and Archivo Expanded, smallest 14 px, none under 12); hardcoded-copy AST check (the repo ESLint has no JSX-text rule): none found | `docs/evidence/W1/{MATRIX,TYPE-REPORT,COPY-LINT}.md` |

Not done:

| Item | Why |
| --- | --- |
| A room photo for every material | The pack photographs each product in one finish. B1 follows the choice only where a real photo exists and shows the material itself otherwise |
| windows-150 warn | At 1280 × 610 the rail tiles end below the fold; shrinking the room further would lose the band-over-photo move |
| On the capped 1440 hero the band covers the sofa's base | The 45svh cap trades the coffee table for the rail being in the first screen on short laptops |
