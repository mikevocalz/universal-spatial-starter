# Store contract: Index

The spec that storefront screens are built and critiqued against. Direction: Index, the material-library direction ([DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) says why it was chosen). Template: `atelier-designer-pro/references/store-contract.md`. Copy lives in `packages/app/storefront/copy/` (one module per screen) until each object moves into a planned Payload global (`shop-home`, `product-page`, `bag`).

## 1. Product page anatomy

| # | Section | Contents | Layout |
| --- | --- | --- | --- |
| 1 | Gallery | 4:5 packshot with the chosen swatch (1:1) crossing its lower-right corner, and the caption under it | Compact: first. From `lg`: left column, 7/12 |
| 2 | Identity | Collection, title (Archivo expanded, bold), `designNote` | Compact: after the gallery. From `lg`: right column, sticky |
| 3 | Price | "From" plus the Medusa price (§2) | Directly under the title |
| 4 | Materials | One 56pt row per option: swatch photo, name, "Selected" on the chosen row | `role="radiogroup"`; the name is the accessible label |
| 5 | Buy box | Add to bag; on success "Added to your bag" with a View bag link | The only filled button on the page |
| 6 | Objections | View in your room (app only), dimensions in cm, delivery | One label and one line each |
| 7 | Room | 3:2 lifestyle | Compact: last. From `lg`: under the packshot |
| 8 | B3 bento | "View in your room" dominant, with dimensions, materials, care, delivery | Only once a 3D model for the product is approved (decision 10); until then omitted |
| 9 | Related | Same collection as a catalogue row | When collection pages exist |

Not yet shown, waiting on data: lead time per material (Medusa has no week count per variant, so the page says "Made to order") and the returns policy text (no Payload global holds it yet, and none is invented).

## 2. Price typography

- Face: Archivo at normal width (100%), never the expanded display width. Weight 500 on the product page, 400 in cards, 600 for the bag subtotal.
- Figures: `tabular-nums lining-nums` everywhere a price appears (`packages/app/storefront/parts.tsx:Price`), so a column of prices aligns.
- Format: `formatMoney` (`packages/app/storefront/money.ts`). Whole dollars when the amount has no cents (`$3,495`), two decimals otherwise (`$89.50`); minus is U+2212. Amounts are integers in minor units with a currency code; `formatMoney` throws on a fraction.
- Sizes: card 16px, product page 24px, bag line 18px, bag subtotal 30px.
- "From" precedes a product's base price until the material is chosen and Medusa returns the variant price.
- The client never computes a total. The bag sends `{ slug, material, quantity }` lines and the server prices them (`packages/app/storefront/quote.ts:quoteBag`, called from a server action). Delivery and tax read "priced at checkout from your ZIP code" until Medusa's shipping options and Stripe Tax provider are wired ([ADR 0008](../adr/0008-tax-and-shipping.md)).

## 3. Swatch behaviour

- Tiles are the pack's swatch photographs, never flat colour.
- Home: the rail is a radio group of all ten materials. Choosing one narrows the grid to pieces made in it and titles the grid "Pieces in <material>"; choosing it again, or "Show every piece", clears it.
- Product page: choosing a row moves the chip on the packshot to that cloth and names it in the caption. The packshot does not change, because the pack has one photographed finish per product; the caption says so. Never tint a photo to fake a fabric.
- Selected state: a 2px `accent-ink` border plus the bold name and "Selected" text, so it survives greyscale and High Contrast.
- Targets: rail tiles 112pt wide, rows 56pt tall, both above 44pt.
- The choice is carried into the bag line, where the chip crosses the thumbnail.
- To do with the real catalog: keep the choice in the URL on web (`?material=`), show lead time per material, explain unavailable combinations, and offer a free sample beside the rows.

## 4. Photography ratios

| Frame | Ratio | Focal rule |
| --- | --- | --- |
| Product | 4:5 | Whole piece, centred, same scale across a grid |
| Lifestyle | 3:2 | Whole piece. Halo Floor Lamp's scene is 4:5 as generated; crop it 4:5 where it appears alone |
| Hero | 21:9 from `sm` and 16:9 in content bands; 4:5 on compact | The sofa sits in the lower third so the material band can cross it without covering the piece |
| Swatch | 1:1 | Fill the tile; no edge |

## 5. Bento register

| ID | Where | Dominant module | Status |
| --- | --- | --- | --- |
| B1 | Shop home, after the six pieces | Arc Modular Sofa lifestyle (Soft Forms) | Shipped in the Index home (`EditorialB1`) |
| B2 | Collection landing | Collection hero with designer note | When collection pages exist |
| B3 | Product page, below the buy box | View in your room | Once a model is approved |
| B4–B7 | Spaces, Showroom, Account, Studio+ | Not specified here | Not tracked here |

B1 modules, desktop 12 columns, as built (`packages/app/screens/labs/directions/IndexHome.tsx:EditorialB1`). Every action opens a live product page; the collection, delivery and material pages are not built yet, so no module links to them.

| Module | Span | Content | Action | Compact order |
| --- | --- | --- | --- | --- |
| Soft Forms room (dominant) | 7 × 2 | Arc sofa lifestyle, collection line | See the Arc Modular Sofa | 1 |
| Ivory bouclé | 5 × 1 | Swatch strip, which pieces use it | See the Solace Swivel Chair | 2 |
| Drift Daybed | 5 × 1 | Daybed lifestyle, design note | See the Drift Daybed | 4 |
| Walnut Line | 4 × 1 | Form Lounge Chair packshot | See the Form Lounge Chair | 3 |
| Travertine Studio | 8 × 1 | Dining hero | See the Terra Dining Table | 5 |

Layout model (`packages/ui/bento/rules.ts`): modules pack in order into bands on the 12-column grid; the first module sets the band's rows, later ones open a column or stack under the last at the same width, and a band closes at exactly 12 columns. B1 packs as [room 7×2 | bouclé 5×1 over daybed 5×1] then [walnut 4×1 | dining 8×1].

Never bento: catalog grids, search, the bag, checkout, forms, chat, spec tables, long copy, navigation.

## 6. Signature moments

Built with Kinetrell motion ([KINETRELL_MOTION.md](../KINETRELL_MOTION.md)); storyboards only here.

| Screen | Signature |
| --- | --- |
| Home | Choosing a material: the tile's border draws in (120 ms, standard); cards leaving the grid fade out (200 ms), the rest close the gap (300 ms, emphasized); the grid heading changes in place. Reduced motion: the filtered grid appears in one frame. |
| Product page | Choosing a row: the chip on the packshot crossfades to the new cloth and settles 8pt up into place (200 ms, emphasized); the caption updates with it. Reduced motion: the chip swaps with no travel. |
| Showroom | Not storyboarded yet; the rule is the same: the material, not the camera, is the moving part. |

## 7. States

| State | Product page | Bag |
| --- | --- | --- |
| Loading | Photos show their 16px blurred placeholder from the manifest; text is server-rendered | Server render shows the heading; lines arrive with the first quote; `aria-busy` while re-pricing, "Updating prices" in a live region |
| Empty | n/a | "Your bag is empty", why it might be (session-only bag), and "Browse the six lead pieces" |
| Error | Product not found: Next not-found | A failed quote keeps the lines and shows the last good subtotal |
| Offline | Bundled photos still render (`@acme/assets/images`) | Bag readable from session storage; checkout disabled with its reason |
| Out of stock / lead time | Waits on Medusa inventory | Same |
| Checkout | n/a | Disabled outline button with "Checkout opens with payments…" until payments go live |

## 8. Layering plan

- Home first screen: plane 1 the room photo, plane 2 the travertine band holding the headline and rail, which crosses the photo's lower edge, plane 3 the selected tile's ring. Below: the grid (cards on the ground), then the dining room photo with the delivery copy.
- Product page: packshot, the swatch chip crossing its corner with a 4px ground border, the sticky buy box.
- Bag: thumbnail with its swatch chip crossing the corner, on the line; the summary as a raised panel.

## 9. Rut items used

- Expanded grotesque display. Reason: it reads as a catalogue index heading and is the same family as the text, which keeps the store to one family on native.
- Hairline rules between material rows and bag lines. Reason: they make the rows a list a shopper scans, not decoration.
