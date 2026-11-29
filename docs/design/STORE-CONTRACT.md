# Store contract: Index

The spec that storefront screens are built and critiqued against. Direction: Index (DIRECTIONS.md). Template: `atelier-designer-pro/references/store-contract.md`. Copy lives in `packages/app/storefront/copy/` (one module per screen) until W5 moves each object into its Payload global (`shop-home`, `product-page`, `bag`).

## 1. Product page anatomy

| # | Section | Contents | Layout |
| --- | --- | --- | --- |
| 1 | Gallery | 4:5 packshot on its mat; the chosen swatch (1:1) with its name crossing the mat's lower-right edge; the caption ("Shown in ivory bouclé." or "Sage wool sample. The photos show ivory bouclé; …") | Compact: first, caption inside the mat under the photo. From `md`: caption floats on the photo's lower-left on a solid raised band. From `lg`: left column sized so the 4:5 packshot, the chip and its name fit the first screen (`min(58%, (100svh − 12rem) × 0.8 + 1rem)`) |
| 2 | Identity | Collection, title (Archivo expanded, bold), `designNote` | From `lg`: right column, sticky, the design note under the price. Compact: the design note follows the objections, so the four objections stay inside two phone screens |
| 3 | Price | "From" plus the Medusa price (§2) | Directly under the title |
| 4 | Materials | "Material" with the count, then one 48pt row per option: swatch photo, name, "Selected" on the chosen row | `role="radiogroup"`, one Tab stop, arrows move the choice; the name is the accessible label |
| 5 | Buy box | "Made to order in <material>.", Add to bag; on success "<Piece> in <material> is in your bag." with a View bag link | The only filled button on the page. Compact: a buy bar sticky to the viewport bottom carries the chosen swatch, its name, the price and Add to bag from the first screen, and comes to rest at the page end. From `lg`: inline in the sticky right column |
| 6 | Objections | Dimensions in cm, View in your room (app only; on web it says how to get it and what happens without camera access), delivery | One label and one line each. At 320 × 640 all three labels start within the first two screens (1,280 CSS px): Dimensions at 1,043, View in your room at 1,105, Delivery at 1,271, measured in Playwright Chromium |
| 7 | Room | 3:2 lifestyle, captioned with the material it shows ("The room photo shows it in ivory bouclé.") | Compact: last. From `lg`: under the packshot |
| 8 | B3 bento | "View in your room" dominant, with dimensions, materials, care, delivery | Only once W7 approves a model for the product (decision 10); until then omitted |
| 9 | Related | Same collection as a catalogue row | W5, when collection pages exist |

Not yet shown, waiting on data: lead time per material and returns (BRIEF.md "Open").

## 2. Price typography

- Face: Archivo at normal width (100%), never the expanded display width. Weight 500 on the product page, 400 in cards, 600 for the bag subtotal.
- Figures: `tabular-nums lining-nums` everywhere a price appears (`packages/app/storefront/parts.tsx:Price`), so a column of prices aligns.
- Format: `formatMoney` (`packages/app/storefront/money.ts`). Whole dollars when the amount has no cents (`$3,495`), two decimals otherwise (`$89.50`); minus is U+2212. Amounts are integers in minor units with a currency code (law 9); `formatMoney` throws on a fraction.
- Sizes: card 16px, product page 24px, bag line 18px, bag subtotal 30px.
- "From" precedes a product's base price until the material is chosen and Medusa returns the variant price.
- The client never computes a total. The bag sends `{ slug, material, quantity }` lines and the server prices them (`packages/app/storefront/quote.ts:quoteBag`, called from a server action). Delivery and tax read "priced at checkout from your ZIP code" until Medusa's shipping options and Stripe Tax provider are wired (Prompt 3, M4).

## 3. Swatch behaviour

- Tiles are the pack's swatch photographs, never flat colour.
- Home: the rail is a radio group of all ten materials. Choosing one narrows the grid to pieces made in it, titles the grid "2 pieces in sage wool", lays the chosen cloth's chip across each remaining packshot (the same move as the product page) and outlines it in each card's tile strip; choosing it again, or "Show every piece", clears it. Every card shows its materials as a strip of real tiles, so the grid reads as a sample book index.
- Product page: choosing a row crossfades the chip on the packshot to that cloth (Kinetrell `SwatchCrossfade`) and names it in the caption. The packshot does not change, because the pack has one photographed finish per product (the first in `materialOptions`); the caption says which. Never tint a photo to fake a fabric.
- Sage has one job: the filled primary action (`cta`). Selected state: a 2px ink (`text`) border plus the bold name (underlined on the home tile) and "Selected" text on the product row, so it survives greyscale. In forced colours the chosen border is the system `Highlight` colour and the rest `Canvas` (`chosenBorder` in `index-parts.tsx`). The filled actions and the home rail tiles get a `ButtonText` edge in forced colours, where their fill is dropped.
- Targets: rail tiles at least 112pt wide (the name never wraps; a long name widens its tile), rows 48pt tall, both above 44pt.
- The choice is in the web URL as `?material=<id>` on home and on the product page (`packages/app/storefront/material-param.ts`): read on mount, written with `history.replaceState` (no history entry, no `useSearchParams`, so the pages stay static). A home filter carries into every card link, so the product page opens on that cloth; arriving with an unknown id falls back to the photographed one.
- Grid cards show their materials as one continuous strip of cloth with the count beside it ("5 materials"): a caption inside the card's one link, not buttons. When fewer than three pieces match, the row closes with the material itself at the cards' height ("Sage wool, up close", "2 pieces are made in it.").
- The choice is carried into the bag line, where a 96pt chip with the material's name crosses the thumbnail's lower edge, and "Other materials for this piece" opens the product page on the line's cloth.
- To do with the real catalog (W5 and M5): show lead time per material, explain unavailable combinations, and offer a free sample beside the rows. None of these is shown now, because none of the data exists.

## 4. Photography ratios

| Frame | Ratio | Focal rule |
| --- | --- | --- |
| Product | 4:5 | Whole piece, centred, same scale across a grid |
| Lifestyle | 3:2 | Whole piece. Halo Floor Lamp's scene is 4:5 as generated; crop it 4:5 where it appears alone |
| Hero | 21:9 from `sm`, capped at 45% of the viewport height from `lg`; 16:9 in content bands; 1:1 on compact | 1:1 (was 4:5) so the room, the headline and the first rail tiles all fit the 320 × 640 first screen; the square centre crop keeps the whole sofa, and the band crosses its base. The `lg` cap keeps the headline and rail in the first screen of short laptop windows (1280 × 610, 1536 × 730), which `matrix.mjs` flagged |
| Swatch | 1:1 | Fill the tile; no edge |

## 5. Bento register

| ID | Where | Dominant module | Status |
| --- | --- | --- | --- |
| B1 | Shop home, after the six pieces | Arc Modular Sofa lifestyle (Soft Forms) | Shipped in the Index home (`EditorialB1`, W1 part 4) |
| B2 | Collection landing | Collection hero with designer note | W5 |
| B3 | Product page, below the buy box | View in your room | W7, once a model is approved |
| B4–B7 | Spaces, Showroom, Account, Studio+ | As in the master prompt W1 | Their workstreams |

B1 modules, desktop 12 columns, as built (`packages/app/screens/labs/directions/IndexHome.tsx:EditorialB1`). Every action opens a live product page; the collection, delivery and material pages are not built yet, so no module links to them.

| Module | Span | Content | Action | Compact order |
| --- | --- | --- | --- | --- |
| Room (dominant) | 7 × 2 | Arc sofa lifestyle, Soft Forms. Follows the home filter: a piece photographed in the chosen material shows its room ("Cognac leather, in a room": Form Lounge Chair; ivory bouclé: Arc; travertine: Terra), with the action carrying `?material=`; with no room photo in that material, the material up close ("Oatmeal linen, up close"), unless the grid already closes with it, when the Soft Forms room stays | See the Arc Modular Sofa, or the followed piece | 1 |
| Ivory bouclé | 5 × 1 | Swatch strip, which pieces are photographed in it | See the Solace Swivel Chair | 2 |
| Drift Daybed | 5 × 1 | Daybed lifestyle, design note | See the Drift Daybed | 4 |
| Walnut Line | 4 × 1 | Form Lounge Chair lifestyle, 3:2 (was a 4:5 packshot that cut the chair's back) | See the Form Lounge Chair | 3 |
| Travertine Studio | 8 × 1 | Terra Dining Table lifestyle, 3:2 (the dining hero moved to the delivery section) | See the Terra Dining Table | 5 |

Layout model (`packages/ui/bento/rules.ts`): modules pack in order into bands on the 12-column grid; the first module sets the band's rows, later ones open a column or stack under the last at the same width, and a band closes at exactly 12 columns. B1 packs as [room 7×2 | bouclé 5×1 over daybed 5×1] then [walnut 4×1 | dining 8×1].

Never bento: catalog grids, search, the bag, checkout, forms, chat, spec tables, long copy, navigation.

## 6. Signature moments

| Screen | Signature | Built |
| --- | --- | --- |
| Home | Choosing a material reorganises the page: the tile takes the accent ring, the grid narrows and is retitled with the count ("2 pieces in sage wool"), the chosen cloth's chip crosses each remaining packshot and is outlined in each card's tile strip, and the card links carry the cloth to the product page. When fewer than three pieces match, the row closes with the material itself up close; below the grid, B1's dominant module follows the choice to a room photographed in that material, or to the material up close (§5). The chips crossfade when the choice changes between two cloths a card shares. Reduced motion: the chips swap with no fade. | Chips through `SwatchChip` (Kinetrell `SwatchCrossfade`); the filter itself is instant |
| Product page | Choosing a row: the chip on the packshot crossfades to the new cloth (`swatchCrossfadeMotion`, `duration.quick` 240 ms, `ease.enter`); the caption, the buy bar's swatch and name, and the URL change with it. Reduced motion: the chip swaps in one frame (the recipe's `finish` rest). | `SwatchChip` in `packages/app/storefront/swatch-chip.tsx` |
| Bag | The chip stays on every line's thumbnail, and "Other materials for this piece" reopens the product on that cloth. | Static |
| Showroom | W7 writes it; the rule is the same: the material, not the camera, is the moving part. | W7 |

The crossfade pulls GSAP, so `SwatchChip` loads it with `React.lazy` after hydration: the server HTML and the first frame show the plain swatch photo (the crossfade's resting frame) and the storefront's first-load JS does not grow by the recipe. Measured after round 2 of the jury gate: home 198,483, product page 194,518 and bag 191,991 bytes gzip first-load JS, against budgets of 199,875, 195,865 and 194,660.

## 7. States

Every state below is a real code path. None is a `?state=` switch.

| State | Home | Product page | Bag |
| --- | --- | --- | --- |
| Loading | Server-rendered text; photos show their 16px blurred placeholder from the manifest | Same; the price, materials and buy bar are in the server HTML | Until the session bag is read and first priced: skeleton lines at the real line's fixed heights, one per line in the session, a skeleton subtotal, "Pricing your bag" in a live region, `aria-busy` on main |
| Empty | Not reachable: every one of the ten materials has at least one lead piece | n/a | "Your bag is empty", why (session bag), and the ten material tiles, each opening home filtered to it, so the empty bag starts the material choice |
| Error | n/a (no client request) | Unknown slug: `products/[slug]/not-found.tsx` renders "This piece isn’t in the catalogue" with the six pieces that exist, status 404 | A failed re-price (server action throws) keeps the lines at the quantities chosen, shows the last good subtotal and each line total marked "Last confirmed" (a line holding more than one also shows "$3,495 each"), and offers "Price the bag again" |
| Offline | `navigator.onLine` and its events (`packages/app/storefront/online.ts`): a notice that photos on the page still show and prices are from when it opened | Notice under the price: price from when the page opened; adding still works and the bag re-prices when back online | Notice; lines stay; subtotal marked "Last confirmed"; no re-price until the `online` event, then it re-prices by itself |
| Out of stock / lead time | n/a | Designed, not shown: "Made to order in <material>." sits in the buy box today. With Medusa inventory a material row will carry its lead time as text beside the name ("12 weeks"), never a strike-through, and an unavailable material stays in the list with the reason. Not built, because no stock or lead-time data exists to drive it | Same text on the line before checkout, from Medusa |
| Permission (camera) | n/a | Web has no room view; the "View in your room" line says the iPhone and Android app does it, that it asks for camera access first, and that the dimensions are the check without it. Native, when access is refused: `cameraDenied` ("Camera access is off … check the space with the dimensions") | n/a |
| Checkout | n/a | n/a | Disabled outline button with "Checkout isn’t open yet…" until payments go live |

Captures, one per state per screen, light and dark, 1440 and 320: `docs/evidence/W1/directions/index-<screen>-<state>-<width>[-dark].png` (`tooling/shoot-directions.mjs`).

## 8. Layering plan

- Home first screen: plane 1 the room photo, plane 2 the travertine band holding the headline and rail, which crosses the photo's lower edge, plane 3 the selected tile's ring. Below: the grid (packshots on mats, each with its material strip), B1, then the delivery section: the dining room (`collection-dining-hero`, 16:9, a home interior; the showroom gallery photo is gone) with "Delivered to the room" and its body set on the photo's upper-left wall from `lg`, on a translucent wash of the wall's own travertine (`bg-atelier-travertine/75`) in fixed ink (`text-atelier-ink`; the photo does not change with the theme). Measured on the real pixels in both themes: minimum 10.51:1 for the heading and 10.63:1 for the body (`docs/evidence/W1/CAPTION-CONTRAST.md`). Below `lg` the same copy rides a raised band across the photo's lower edge. Forced colours: a solid Canvas band.
- Product page: the packshot on its mat (ground), the named swatch chip crossing the mat's edge and the caption floating on the photo's lower-left (floats), the sticky buy box (from `lg`) or the buy bar sticky to the viewport bottom (compact). At 1440 × 900 the chip crosses the packshot's edge inside the first screen.
- Mat: every packshot sits on a raised panel with a hairline edge and an 8pt inset (`mat` in `index-parts.tsx`), so the warm-white seamless reads as a framed print on travertine by day and as an intended light rectangle on the night ground.
- Bag: the subject of every line, the first one in the first screen, is the packshot on its mat with a 96pt chip of the chosen material, named, crossing its lower edge; the summary as a raised panel; on compact a subtotal bar sticky to the viewport bottom, linking to the summary.
- Home on compact: the 1:1 room photo, the raised band crossing its lower edge with the headline and the rail's first two tiles, all inside 320 × 640 (`index-home-first-320x640.png`).

## 9. Rut items used

- Expanded grotesque display. Reason: it reads as a catalogue index heading and is the same family as the text, which keeps the store to one family on native.
- Hairline rules between material rows and bag lines. Reason: they make the rows a list a shopper scans, not decoration.
