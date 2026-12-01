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

## Redesign round 1: directions

Critic: the one continued critic for the redesign, briefed by `docs/evidence/REDESIGN/CRITIC-BRIEF.md`. Inputs: the captures and recordings under each worktree's `docs/evidence/REDESIGN/directions/<x>/`, and the changed source (`git diff HEAD~2` for A and C, `HEAD~1` for B). I read no builder doc. Every PNG was opened at full size, at 1440, 390 and 320, light and dark. Each recording was cut to frames with ffmpeg at 2 fps. Light and dark were checked as different renders by mean pixel value: A home 168 to 102, B home 165 to 150, C home 187 to 123 (red channel). The pack contact sheets and the baseline captures were the comparison. Of the award references, I opened Monolith and Oakâme in Chrome at 1440. Sol'ace returned a Cloudflare block. House Of Corto, Luminaire Authentik and NOMOS were not opened this round.

Paths below are relative to `/Volumes/QNX/work/atelier-dir-<x>/docs/evidence/REDESIGN/directions/<x>/` unless they start with `packages/` or `apps/`, which are relative to that worktree.

No direction reduces to hero, swatch row and a three-across grid, so all three are scored.

### Scores

| Direction | Design | Usability | Creativity | Content | Total | Weighted (0.4/0.3/0.2/0.1) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A, Sample Book | 7 | 6 | 7 | 6 | **26** | 6.6 |
| B, House | 6 | 6 | 5 | 7 | 24 | 5.9 |
| C, Workbench | 5 | 6 | 7 | 6 | 24 | 5.8 |

The award references scored 7.11 to 7.77 weighted. None of the three is there yet.

### Direction A: Sample Book

**Stranger pass.**
- "Made up in 9 pieces" (home hero card, the book rows). I read it as "the sofa comes in nine parts" until I saw it on the Walnut row. It means nine pieces are offered in this cloth.
- "03 of 10" over the hero name. It does not say what the ten are until the reader finds the rail.
- "The book, page by page" and "Scroll, and the plate turns with you": an internal metaphor. A shopper does not know there is a book.
- The left column of the book section (`home-light/1440-full-02.png`) is 1,300 px of empty ground under one walnut plate once the plate sticks. In a still it reads as a broken layout.
- "In stock" above the price and "Made to order" in the spec on the same product page (`product-light/1440-full-01.png`). One of them is wrong.

**15 lines.**

| # | Line | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Feeling | FAIL | Home and product carry the material (`home-light/1440.png`: the cloth is the ground; `product-light/1440.png`: the cloth close-up leads the gallery). No bag was built or shot, so the third capture does not exist. |
| 2 | Not a slop face | PASS | One feature from Paper Edition (mono eyebrows: "03 of 10 Upholstery", "11 pieces / 7 materials"); one from the theme store (4-up identical cards, `collection-light/1440-full-02.png`). At most one per face. |
| 3 | First screen | FAIL | Home passes at 1440 and 390 (`home-light/390.png`: cloth ground, packshot plate crossing it, card with "From $2,895" and "See the Cove Loveseat" at y≈738 of 844). Product 390 passes with the sticky price bar (`product-dark/390-dark.png`). The bag does not exist. Collection has no action in the first screen at any width (`collection-light/scan.json` warn). |
| 4 | Product page anatomy | FAIL | No returns, no samples, no doorway check (`product-light/390-full-01.png`). "In stock" contradicts "Made to order". |
| 5 | Price | PASS | Medusa through `createCommerceClient().products.byHandle` (`apps/web/app/labs/directions/a/catalog.ts:cachedDetail`); `formatMoney` in `packages/app/screens/labs/directions/a/parts.web.tsx:52`; seed fallback sets price null (`model.ts:112`). No price arithmetic in the diff. |
| 6 | Typography | PASS | Two families, Anybody and IBM Plex Mono (`home-light/scan.json` fonts: 68% / 32%). Smallest size 12. Note: setting every price in mono makes "$3,495" read like a code value, and the 4.5 px tracking on the comma looks wrong at 24 px. |
| 7 | Colour and theme | PASS | No raw hex or px outside `packages/theme/directions/a.ts` in the diff. Dark is designed: charcoal cards over the full-strength cloth (`home-dark/1440-dark.png`). Accent problem: the sage CTA stays sage on the terracotta page (`signature-tabs/loop.mp4`, frames 8 to 15). |
| 8 | Photography | FAIL | The Atlas task chair lifestyle sits in a packshot grid (`collection-light/1440-full-02.png`, row 3, col 1). The 1:1 swatch photo is blown up to a 1440×820 ground and the wool goes soft and blotchy (`home-light/1440.png`). |
| 9 | Swatches | FAIL | Real tiles, named, rows 56 pt. Home swaps the packshot to a piece made in that cloth, which is honest. No `?material=` in any route (grep of `apps/web/app/labs/directions/a` for `searchParams` is empty). High Contrast not run. |
| 10 | Bento | PASS | Home "From the collections": 5 modules, one dominant, asymmetric, an action in each (`home-light/1440-full-03.png`). Collection B2 has two modules that both go to the Cove Loveseat (`collection-light/1440-full-01.png`); fix the duplicate. |
| 11 | Copy | FAIL | Strings live in `packages/app/storefront/copy/sample-book.ts`, not Payload. "Made up in 9 pieces" is trade jargon on a shopper's screen. |
| 12 | States | FAIL | None captured. |
| 13 | Device matrix | FAIL | 320, 390 and 1440 only; no tablet or foldable. At 390 the card price wraps to "From / $3,495" under the swatches (`collection-dark/390-dark-full-02.png`). At 320 "From $2,895" runs into the card's right padding (`home-light/320.png`). |
| 14 | Web vitals | NOT VERIFIED | No trace. Measure LCP on the home hero; the ground is a full-bleed photo. |
| 15 | Platform truth | FAIL | Every screen is `.web.tsx` (`packages/app/screens/labs/directions/a/`), so there is no native screen. The right rail from PR #19 is absent from every capture. Motion goes through `@acme/ui/motion-recipes` and Kinetrell Lenis (`parts.web.tsx:93`), which passes. |

4 PASS, 10 FAIL, 1 NOT VERIFIED.

**Scores.**
- Design 7. The cloth as the whole ground with the packshot plate crossing it is the only first screen of the three that I would save. Below it, the page goes flat: a list of ten giant names, then a bento, then a six-row list, and the collection drops into a stock 4-up grid. One change: give the book section a second plane, so the plate stays big and crosses the row it belongs to, and remove the empty left column.
- Usability 6. The product page answers price and cloth fast, and the 390 sticky bar is right. Returns, samples and the stock contradiction cost the point. One change: replace "In stock" with the Medusa lead time for the chosen cloth and add returns and a free-sample line beside the cloth rows.
- Creativity 7. Pick a cloth and the room becomes that cloth: a stranger understands it in one tap, and nobody in the reference set does it. One change: make the switch on the product page do the same (the gallery ground becomes the chosen cloth), so the signature is not home-only.
- Content 6. Specific and honest ("Your choice changes the order, not the photograph"). The book metaphor and "made up" leak the builder's vocabulary. One change: rewrite "Made up in 9 pieces" as "Offered on 9 pieces" and cut "The book, page by page".

**Five changes.**
1. Product page, gallery: set the chosen cloth as the full-bleed ground behind the packshot, as home does, and keep the "photographed in ivory bouclé" line. The signature then lives where the money is.
2. Home, book section: kill the empty left column. Let the sticky plate overlap the active row's left edge, or set the rows full width with the plate inside the active row.
3. Collection: replace the 4-up identical grid with the book treatment (one row per piece, cloth chips, dimensions, price), the same as home's "Six pieces to start with", and remove the Atlas lifestyle from the packshot set.
4. Prices: set them in Anybody at normal width with tabular lining figures, not Plex Mono. Keep mono for dimensions only.
5. Build the bag in this direction, with the chosen cloth carried onto the line, and shoot it. Line 1 cannot pass without it.

### Direction B: House

**Stranger pass.**
- The gold dots. On a phone only one of the three shows (`home-light/390.png`), so "3 pieces in this room" counts dots I cannot find.
- "Back to the living room" on the product page assumes I came from that room. From search or the collection it points somewhere I have never been.
- The "Halo Floor Lamp" hotspot sits on the lamp in `home-hero`, which has a curved arm. The Halo packshot is a straight stem. A shopper who taps it gets a different lamp.
- At 390 the "Seen in" label is hidden under the photo edge; the card starts mid-heading (`product-light/390-full-02.jpg`).

**15 lines.**

| # | Line | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Feeling | FAIL | The room leads; the cloth does not. Material shows as one row in the buy panel (`product-light/1440.png`) and as flat dots on collection. No bag shot. |
| 2 | Not a slop face | FAIL | Theme store: warm beige ground, full-bleed lifestyle hero with a large serif headline, a 5-across identical related row (`product-light/1440-full-02.jpg`). App-template face: colour-dot swatch row on collection cards (`collection-light/1440-full-02.jpg`). Three from one face. |
| 3 | First screen | FAIL | Home and product pass at 1440 and 390 (`product-light/390.png`: price and Add to bag at y≈930 of 1688 px, so inside the 844 pt viewport). No bag. |
| 4 | Product page anatomy | FAIL | Lead time and material sit next to the price, which is right. No returns, no samples, no doorway check. |
| 5 | Price | PASS | `apps/web/app/labs/directions/b/medusa.ts:medusaProduct`, shared `Price` in `packages/app/screens/labs/directions/b/parts.tsx:49`, `tabular-nums` on every price. Note: the price is set in the display serif at 3xl (`HouseProduct.tsx:121`), which slop.md §3 names. |
| 6 | Typography | PASS | Newsreader and the store sans, two families; smallest 14. |
| 7 | Colour and theme | FAIL | Tokens clean (hex only in `packages/theme/direction-b.ts`). Dark is not designed: the photo stays and the chips flip to near-black, a mean change of 165 to 150 against A's 168 to 102 (`home-dark/1440-dark.png`). |
| 8 | Photography | FAIL | The Halo hotspot labels a lamp that is not the Halo. Rooms are cropped to the viewport (100svh, so about 16:10 at 1440), not 16:9 or 3:2 (`apps/web/app/labs/directions/b/house.css:.house-room`). |
| 9 | Swatches | FAIL | Product rows are real tiles. Collection cards use flat colour circles. No `?material=`. |
| 10 | Bento | PASS | "What stands in these rooms": 5 modules, one dominant, an action in each (`home-light/1440-full-02.jpg`). |
| 11 | Copy | FAIL | `packages/app/storefront/copy/house.ts`, not Payload. "Walk into Soft Forms" is a brochure verb. |
| 12 | States | FAIL | None captured. |
| 13 | Device matrix | FAIL | No tablet or foldable. "Seen in" collision at 390. |
| 14 | Web vitals | NOT VERIFIED | No trace. Three full-viewport rooms on home make LCP the risk. |
| 15 | Platform truth | FAIL | Raw `<div>` and `<span>` in `packages/app` (`parts.tsx:107`, `HouseHome.tsx:39`) and an inline style object (`parts.tsx:107`). No right rail in any capture. Motion through `@acme/ui/motion-recipes` passes. |

3 PASS, 11 FAIL, 1 NOT VERIFIED.

**Scores.**
- Design 6. The room photographs are framed with the most confidence of the three and the buy panel crossing the sofa (`product-light/1440.png`) is a good float. The serif headline over a beige room with gold dots is the luxury-theme look with better pictures. One change: drop the serif headline from the photo and let a cloth or price float carry the type.
- Usability 6. The product page buy panel with lead time, material and price together is the clearest of the three. Hotspots that vanish on a phone hide two of three products. One change: on compact, list every piece in the room under the photo with its cloth chip and price, and show all hotspots.
- Creativity 5. Shop-the-room hotspots are a common pattern, and the shared-element flight completes in 80 ms (`signature/flight/strip.png`: 0 ms is the thumbnail, 80 ms is already the hero), so nobody sees it. One change: tie the room to the cloth, so choosing ivory bouclé or sage wool re-dresses the room's labels and the hotspot pieces swap to the pieces made in that cloth.
- Content 7. The room captions are the best writing in the round ("Afternoon light on a limewashed wall. The Arc sofa in ivory bouclé, the Form chair in cognac leather, a brass lamp by the window."). One change: remove "Back to the living room" unless the referrer was that room; say "In the living room" instead.

**Five changes.**
1. Fix the Halo hotspot: point it at nothing, or at a room where the Halo stands.
2. Replace the colour dots on collection cards with the pack swatch tiles.
3. Design a dark theme (walnut or espresso ground for the panels and the type band, not black chips over a light photo).
4. Slow the shared-element flight to the token durations (300 to 500 ms) so it is visible, or drop it.
5. Fix the "Seen in" card at 390 so the label sits below the photo edge.

### Direction C: Workbench

**Stranger pass.**
- "Hold the cloth against the sofa" with a divider: dragging it reveals a flat swatch beside an ivory sofa. I expected the sofa re-covered. The small print explains it is not, which is honest but means the interaction answers a question nobody asked.
- The cropped "ATELIER" on home: the R's leg hangs past the photo's right edge into the swatch column (`home/1440.png` x≈1105 to 1115). It reads as a mistake.
- The tilted swatch tiles. The first tile ("Ivory bouclé") lies across the edge of the green cloth photo and its label sits on the cloth (`home/1440.png`).
- Collection 1440: a 520 px empty gap between the lead photo and the right column (`collection/1440.png`, x 800 to 1326).

**15 lines.**

| # | Line | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Feeling | FAIL | Home and product keep the cloth beside the piece. No bag shot. |
| 2 | Not a slop face | FAIL | Theme store: warm beige ground (the limewash token sits close to the packshot backdrop) and 4-up identical cards twice (`product/1440-full-02.png`, `collection/1440-full-02.png`). Two from one face. Rut: dark plus condensed in the walnut theme, and a beige ground copied from the backdrop. |
| 3 | First screen | FAIL | Home passes at 390 (`home/390.png`: price and CTA at y≈630 of 844). Product at 390 does not: Add to bag sits at y≈1040 css px (`product/390-full-01.png`). No bag. |
| 4 | Product page anatomy | FAIL | No returns, samples or doorway check; "Made to order, delivered to the room" has no lead time. |
| 5 | Price | PASS | `apps/web/app/labs/directions/c/data.ts:medusaProduct`, per-cloth variant prices (`pieceWithCloths`), `formatMoney` with `tabular-nums lining-nums` (`packages/app/screens/labs/directions/workbench/parts.tsx:25`). "Price in sage wool" is the best price label in the round. |
| 6 | Typography | PASS | Bricolage Condensed and the store sans. Note: the "Soft Forms" display collides with itself, the f and t overlap at 1440 (`collection/1440.png`). |
| 7 | Colour and theme | PASS | Tokens sampled from pack swatches with reasons (`packages/theme/tokens.ts:workbench`). Dark is designed, a walnut field (`home-dark/1440-dark.png`). |
| 8 | Photography | FAIL | The Harbor lifestyle is cropped tall on collection, neither 3:2 nor 4:5 (`collection/1440.png`). Packshots float small inside raised boxes on the home bento (`home/1440-full-03.png`). |
| 9 | Swatches | FAIL | Real tiles, named, the divider shows the chosen cloth. No `?material=`. Tilted tiles cross other elements. |
| 10 | Bento | FAIL | Collection bento leaves a 520 px hole at 1440 (`collection/1440.png`). |
| 11 | Copy | FAIL | `packages/app/storefront/copy/workbench.ts`, not Payload. "Four collections, one workshop" is a two-beat headline. |
| 12 | States | FAIL | None captured. |
| 13 | Device matrix | FAIL | "Soft For" clipped at the right edge at 390 (`collection/390.png`). No tablet or foldable. |
| 14 | Web vitals | NOT VERIFIED | No trace. |
| 15 | Platform truth | FAIL | No right rail in any capture. New Kinetrell recipes with native files (`packages/ui/motion-recipes/ClothDivider.native.tsx`) pass, but `PickUpSwatch.native.tsx` is a press stub with the drag not built. Screens are universal `.tsx`, which is better than A. |

3 PASS, 11 FAIL, 1 NOT VERIFIED.

**Scores.**
- Design 5. The walnut dark theme is owned and the product page title block crossing the cloth is a good float (`product/1440.png`). Clipped and colliding display type, tilted tiles over photos and a holed bento make it look unfinished. One change: stop cropping the display word against the photo; set it whole.
- Usability 6. "Price in sage wool" beside the CTA on home is excellent. The product buy box is below the first phone screen. One change: pin price and Add to bag to the bottom at 390, as A does.
- Creativity 7. Picking up a sample and laying it on the sofa comes from the concept and a stranger would describe it to a friend. The divider half of it is a before-and-after slider that compares a sofa with a flat swatch. One change: drop the divider, keep the pick-up, and lay the sample on the sofa's seat in the photograph.
- Content 6. Honest about what the photo is. "Four collections, one workshop" and "Hold the cloth against the sofa" lean on slogan rhythm. One change: replace the home headline with the fact the screen demonstrates: "Five cloths for the Arc Modular Sofa".

### The pick

**Direction A, Sample Book: 26.** B and C tie at 24; C ranks second on Creativity. A scores 7 on Creativity, so the brief's rule allows a pick.

Why B lost: it is the luxury-theme store with good photographs; the cloth, which is the brief's feeling, becomes one row in a panel. Why C lost: its idea is close to A's, but the execution collides and clips on every screen, and its signature shows a swatch beside the sofa rather than on it.

### Worth taking into A

- From C: "Price in <cloth>" as the label over the price on home and product, with per-cloth variant prices from Medusa (`apps/web/app/labs/directions/c/data.ts:pieceWithCloths`). A shows one "From" price.
- From C: the walnut dark ground (`packages/theme/tokens.ts:workbench`), sampled from the walnut swatch, in place of A's neutral charcoal. It belongs to the shoot.
- From C: universal `.tsx` screens instead of A's `.web.tsx`-only screens.
- From B: the product buy panel that carries lead time, chosen material and price together and crosses the lifestyle photo (`product-light/1440.png`).
- From B: the room captions as the voice for lifestyle photos ("Afternoon light on a limewashed wall…").

### Top five changes for A, in order

1. Product page: make the chosen cloth the full-bleed gallery ground behind the packshot plate, as on home.
2. Build and shoot the bag with the cloth carried onto the line; add returns, samples and Medusa lead time to the product page, and remove "In stock".
3. Collection: replace the 4-up grid with the book row (packshot, name, cloth chips, dimensions, price); remove the Atlas lifestyle from it.
4. Home book section: remove the empty left column; the sticky plate crosses the active row.
5. Restore the right rail and drawer from PR #19 on all three routes, and keep the material in the URL (`?material=`).

### Asks declined in advance

None this round. Nothing above asks for a refused default.
