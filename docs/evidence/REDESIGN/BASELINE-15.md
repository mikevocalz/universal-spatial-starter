# Baseline: the 15-line store critique on `main` at `fb159f2`

Auditor lane, 2026-11-30, before any redesign change. Routes: `/shop` (the store home, Payload page `home`) and `/products/arc-sofa`, plus `/bag` after one add. Rubric: the 15 lines in `docs/design/CRITIQUE.md` and the atelier-designer-pro critique reference. The auditor is not the critic; round 3's critic scores from its own brief.

**Build.** Production web build at `fb159f2`, `next start -p 3100`, no `ATELIER_LABS`. Published Payload content (copied seeded database, `home` published) and Medusa prices (`arc-sofa` $3,495, US region). Setup and workarounds: `AUDIT.md` and `BLOCKERS.md`.

**Captures** (`baseline/`, Chromium through Playwright 1.65.1, device scale 1): first screen at 320, 390 and 1440 in light and dark for both routes (`shop-<w>-<theme>.png`, `product-<w>-<theme>.png`), and whole-page captures `shop-1440-light-full.png`, `shop-390-light-full.png`, `product-1440-light-full.png`, `product-390-light-full.png`, `product-390-dark-full.png`, plus `bag-1440-light.png`. The page scrolls inside the shell's `#main`, so the whole-page captures are taken with the viewport set to the scroller's height. Measurements (font sizes, families, element offsets, sideways scroll, Lenis class): `/Volumes/QNX/work/atelier-redesign-logs/shoot.json`.

## The 15 lines

| # | Line | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Feeling | FAIL | The brief's feeling is "Choosing the cloth feels like being handed the sample book", with the material chosen first on home, as a chip on the product photo, and on the bag line (`docs/design/BRIEF.md:20`). `/shop` has no material choice: one bento tile shows ivory bouclé and links to a chair (`shop-1440-light-full.png`). The product photo carries no chip (`product-1440-light-full.png`). Only the bag line names the cloth ("Material: Oatmeal linen", `bag-1440-light.png`). |
| 2 | Not a slop face | FAIL | Shares two features with "The theme store" (atelier-designer-pro `slop.md` §1): warm paper ground behind the photographs, and a grid of identical product cards (six, three across, `shop-1440-light-full.png`). The bento uses white caption boxes of one shape under each photo. Limit is one shared feature. |
| 3 | First screen | FAIL | `/shop` passes at 390 and 1440: photograph, "Furniture made to stay", one action (`shop-390-light.png`, `shop-1440-light.png`). `/products/arc-sofa` fails at 390: the first screen is two photographs only; the name starts below 844 px and the price sits at y = 986 (`product-390-light.png`, `shoot.json`). At 1440 the product page passes (name, price, swatches, Add to bag at y = 709). |
| 4 | Product page anatomy | FAIL | At 390 (two screens = 1,688 px): price y = 986 and Add to bag y = 1,435 are inside; delivery starts at y = 1,772, outside. No lead time ("Made to order" with no weeks), no returns line anywhere on the page, no care or fit objection. Page text in `full.json` (`/Volumes/QNX/work/atelier-redesign-logs/full.json`). |
| 5 | Price | PASS | `$3,495` comes from Medusa (`calculated_price` 3495 on `/store/products?handle=arc-sofa`) and is in the server HTML. `ProductScreen.tsx:158-166` `PriceLine` formats with `formatMoney` in `tabular-nums lining-nums`. The only client conversion is `moneyFromMedusa` (`product-detail.ts:60-63`, main unit to minor unit, no arithmetic on totals). The bag total `$3,495` is Medusa's cart. `storefront/quote.ts:47` multiplies prices, but only the labs bag imports it (`apps/web/app/labs/directions/[direction]/bag/actions.ts`). |
| 6 | Typography | PASS | Two families on both routes, `display` and `sans` (`shoot.json`, every capture), loaded locally in `apps/web/app/fonts.ts`. Smallest visible text 12 px at every width. |
| 7 | Colour and theme | PASS | Dark palette ships and both themes were shot at all three widths (`*-dark.png`); dark ground `rgb(18, 20, 17)`, light `rgb(243, 242, 238)`. `git grep` for six-digit hex in `packages/app` (tests excluded) finds none. One accent (green) on the one filled action per page. Contrast from the registry: `docs/design/CONTRAST.md` reports 383 rows, 0 fail. Contrast was not re-measured in the browser in this pass. |
| 8 | Photography | NOT VERIFIED | Pack images render with crops near 4:5 and 16:9, no grey boxes. Not checked here: provenance rows in `SOURCE_PROVENANCE.md` for each image, and the placeholder on first paint. Round 2's note still stands: the Arc packshot sits on an oak floor while the other packshots are on seamless (`product-1440-light-full.png` against `shop-1440-light-full.png`). |
| 9 | Swatches | FAIL | Real tiles, named in text, targets 56 px tall (radio rows, measured). Choosing "Oatmeal linen" changes the selected radio and carries into the bag, but no photograph changes (`img.currentSrc` list identical before and after) and the page says nothing about why. The URL keeps no `?material=`. High Contrast not checked. |
| 10 | Bento | PASS | `/shop` has one bento, register B1, five modules, one dominant (`room` 7x2), spans 7x2, 5x1, 5x1, 4x1, 8x1, an action in every module (seed `content.ts:248-256`), validated by `bentoProblems` in the Payload block (`blocks/index.ts:72-77`). No bento on the product page or bag. It enters without `BentoReveal` (motion is outside this line). |
| 11 | Copy | FAIL | The home page copy comes from Payload. The product page and bag strings do not: "Add to bag" and "In stock" come from `packages/app/storefront/copy/product.ts:13` and `:17`, and "Sign in to save pieces" from `storefront/copy/wishlist.ts:8`, all string literals in the app package. The hero action says "Shop the Soft Forms collection" and opens a product page, since no collection route exists. |
| 12 | States | FAIL | Loading, error and empty exist in code (`PageSkeleton`, `LoadFailed`, `RootEmptyState` in `ShopScreen.tsx`; the `/shop` server HTML is the `aria-busy="true"` skeleton). No state was captured in this pass or before it. |
| 13 | Device matrix | FAIL | This pass shot 320, 390 and 1440 in both themes, browser only. 360, 720 and 820, foldable folded and open, and tablet are not shot. No sideways scroll at the three widths shot (`scrollWidth` equals the viewport in every row of `shoot.json`). |
| 14 | Web vitals | NOT VERIFIED | Not measured on `/shop` or `/products/[slug]` by anyone. The last numbers are on labs routes (`docs/evidence/W1/PERF.md:113-117`, LCP FAIL). `/shop` sends no hero in its server HTML, which works against LCP. |
| 15 | Platform truth | NOT VERIFIED | Web half holds: no `gsap` or `lenis` import outside Kinetrell (`ROUTES.md`), no `<wdp>` markup found. Native controls and native motion need the simulators, which the owner ruled out for this job (`DECISIONS.md` R3). |

**4 PASS, 8 FAIL, 3 NOT VERIFIED.** The count matches round 2, with different lines: Colour now passes (dark palette landed) and Price passes (Medusa prices landed); Feeling and Not a slop face, which passed on the labs Index direction, fail on the real `/shop`, which has no material rail.

## Jury criteria (auditor's read, not the critic's)

| Criterion | Score | One line |
| --- | --- | --- |
| Design | 6 | Good photographs in a tidy theme: inset text band, white-captioned boxes, a uniform three-across grid; nothing owns the page at 1440 below the hero. |
| Usability | 6 | Price and Add to bag are clear at 1440, but at 390 the product page opens on photos only, swatches change nothing you can see, and lead time and returns are missing. |
| Creativity | 5 | The material-first idea from the brief is absent from the real home; no motion runs on any store route; nothing here would be described to a friend. |
| Content | 6 | Specific product and delivery copy ("two people carry it in, unwrap it and take the packing away"), undercut by a collection CTA that opens a product and no lead time or returns. |

Gate: not passed (needs all four at 8 and all 15 lines PASS).
