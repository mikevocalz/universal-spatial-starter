# Direction A: Sample book

ATELIER is a bound swatch book you can sit on.

Routes, behind the labs flag (`ATELIER_LABS=1` on a production build, on by default in development; gate in `apps/web/app/labs/directions/a/layout.tsx` through `apps/web/lib/labs.ts:labsEnabled`):

| Screen | Route | Screen module |
| --- | --- | --- |
| Home | `/labs/directions/a` | `packages/app/screens/labs/directions/a/SampleBookHome.web.tsx` |
| Product | `/labs/directions/a/products/arc-sofa` (every seed handle) | `SampleBookProduct.web.tsx` |
| Collection | `/labs/directions/a/collections/soft-forms` (every seed collection) | `SampleBookCollection.web.tsx` |

Captures and recordings, production build (`ATELIER_LABS=1`, `next start -p 3201`, Medusa on 9150 from the shared stack): `docs/evidence/REDESIGN/directions/a/`.

| Folder | What |
| --- | --- |
| `home-light`, `home-dark`, `product-light`, `product-dark`, `collection-light`, `collection-dark` | `shoot.mjs` at 320, 390 and 1440 (first screens, full pages at 390 and 1440 sliced into numbered screens, `sheet.png`, `scan.json`) |
| `signature/loop.mp4` | 8 s, 1440 × 900: the page scrolled 3,400px; the cover scrubs, then the book's plate turns page by page |
| `signature-tabs/loop.mp4` | 8 s, 1440 × 900: the pointer lands on the Terracotta velvet tab at 4 s; cloth and piece crossfade to terracotta and the Loom Ottoman |

## Concept

A textile mill's sample book: heavy card pages, a die-cut index down the fore-edge, and on each page a cut of cloth at full size with a typed label stapled under it. You turn to the cloth, then you see what it was made up into. The store works the same way. The material leads every composition at close range, and the piece answers it: choose sage wool and the page shows the Cove Loveseat, the piece the shoot photographed in sage wool.

The category default refused: the furniture Shopify theme (beige ground, serif headline, 4-up grid of rounded product cards, black pill "Shop now"), and the store's own Index look (hero, swatch row, three-across grid of boxed cards).

## Data, all real

- Ten materials and their swatch macros: `packages/app/storefront/materials.ts`, `@acme/assets/images:swatchImage`.
- Which piece answers which material: the first catalog piece whose first material option is that material and which has a packshot in the pack (`model.ts:answeringHandles`, tested in `model.test.ts`). All ten have one: Arc Modular Sofa (ivory bouclé), Dune Sofa (oatmeal linen), Cove Loveseat (sage wool), Harbor Sectional (charcoal felt), Loom Ottoman (terracotta velvet), Form Lounge Chair (cognac leather), Ridge Armchair (espresso leather), Reed Bookcase (natural oak), Strata Media Unit (walnut), Terra Dining Table (travertine).
- Titles, collections, gallery, dimensions: Payload through Medusa's `payload_product` link (`productDetail`), else the seed.
- Prices: Medusa's calculated price for the US region, read at build with `createCommerceClient(...).products.byHandle` (`packages/commerce/storefront/client.ts`) in `apps/web/app/labs/directions/a/catalog.ts:cachedDetail`, cached under `product:<handle>` and `products` like the store's product route, formatted once by `formatMoney`. When Medusa does not answer, the screen says "Price unavailable right now"; it never shows a seed number.
- Copy: `packages/app/storefront/copy/sample-book.ts`, plus the store's `productCopy` for the buy box.

## Tokens

A theme variant, not hardcoded values: `packages/theme/directions/a.ts` redeclares the app's semantic roles, `node packages/theme/directions/build.mjs` emits `packages/theme/directions/a.css` scoped to `[data-direction='a']`, and the route sets that attribute. Every `bg-bg`, `text-text`, `bg-cta` class and every `@acme/ui` component on the route picks up the variant. `packages/theme/directions/a.test.ts` holds every text pair to 4.5:1 and every control and rule pair to 3:1 in light and dark, and fails if `a.css` is stale.

| Role | Light | Dark | Reason |
| --- | --- | --- | --- |
| `bg`, `surface` | `#F4F5F3` card | `#18191A` charcoal felt, taken darker | A cool sample-card white, so the warm photographs carry all the warmth; the night ground comes from the charcoal felt swatch |
| `surface-raised` | `#FFFFFF` | `#222326` | The stapled label and the tipped-in packshot plate |
| `surface-sunken` | `#E6E8E4` | `#0F1011` | Image wells |
| `text` | `#111312` | `#EEEFEC` | |
| `text-muted` | `#555B55` | `#A5A9A2` | Spec lines; 4.5:1 or better on every ground |
| `cta` / `on-cta` | `#78876B` / ink | `#A3B394` / ground | Sage wool: `#78876B` is the mean colour of `swatches/sage-wool-512.webp`. The one filled action is a tab of that cloth |
| `accent` | `#3F4C38` | `#B9C7AC` | The wool's darker fibre, for links |
| `border` | `#CDD1CA` | `#36383C` | Hairlines between pages and spec rows |
| `focus` | `#5D6D52` | `#B9C7AC` | 3:1 on every ground |

Radius: none anywhere; a sample book is cut card. Shadows: none; depth comes from overlap (a white plate laid over cloth).

## Type

| Role | Face | Reason |
| --- | --- | --- |
| Display (`font-display` + `font-stretch-extra-expanded`, weight 900) | Anybody, width 150 | A grotesque with a real width axis. Stretched and black it reads like the stamped index tabs and the mill name on a sample book's spine; the cloth name at poster scale is the type moment of every screen |
| Sub-heads (`font-stretch-expanded`, 700) | Anybody, width 125 | Piece names in lists and labels |
| Reading (`font-sans`) | Anybody, width 100 | One family carries the store; at normal width it is a plain grotesque that reads at 16px |
| Specification (`font-mono`) | IBM Plex Mono 400 and 500 | The typed label under each cut of cloth: family, page, piece count, dimensions, price. Tabular by construction, so prices align without a feature flag |

No display serif. Files: `packages/assets/fonts/directions/` (Fontsource 5.3.0, OFL, provenance rows in `docs/SOURCE_PROVENANCE.md`), loaded by `next/font/local` in `apps/web/app/labs/directions/a/fonts.ts`.

Prices: Plex Mono 400, tabular lining figures, 14px in lists, 20 to 24px in the product buy row, "From" until a variant is chosen.

## Layering plan

| Screen, section | Ground | Subject | Float (what crosses) |
| --- | --- | --- | --- |
| Home, cover | The chosen cloth at full bleed, scrubbed by `ScrollHero` | The stapled label: page and family in mono, the cloth's name at poster scale, the pitch, the piece, its Medusa price and the one action | The packshot plate, tipped in over the label's top edge; the index tabs, the selected tab pulled out of the stack |
| Home, the book | The card ground | Ten ruled pages, one material each | Sticky plate: cloth square with the packshot crossing its lower corner, both turning with the page under the reading line |
| Home, B1 | The hairline grid (1px gaps show the rule colour) | Photographs bled to every module edge | A label card crossing each module's lower edge |
| Home, six pieces | Ruled rows | Packshot, name, collection, cloth chips, dimensions, price | The first row's packshot runs twice the size of the others |
| Home, delivery | The showroom photograph, revealed by `ImageReveal` | | The label card laid over its lower-left corner |
| Product | Ground | Cloth square at close range | Packshot plate tipped in over the cloth's corner; on phones the price and Add to bag row sticks to the bottom edge |
| Collection | Ground | The collection name at 17vw, cut by the page edge | B2's lead room photograph rides up over the foot of the name |

Rut items used (finish.md §7): none of red accent, dark plus condensed, tool-first, split hero or dot matrix. Hairline rules are used, as the ruling of a printed index.

## Grammar

Index and catalogue, asymmetric: every screen is a page of the book.

| Section | Visitor question |
| --- | --- |
| Cover | What is this, and what does a cloth look like up close? |
| The book | What can I have it in, and what was made in each? |
| B1, from the collections | What do the rooms look like? |
| Six pieces | What does it cost? |
| Delivered to the room | How does a sofa get to me? |
| Product | Is this cloth right, what size is it, when does it come, what does it cost? |
| Collection | What else belongs with it, and in which cloths? |

## Bento

Both follow `packages/ui/bento/rules.ts`: `bentoProblems` checks them (throws in development), `bentoLayout` packs them, `compactSequence` orders the phone column, sizes come from `BENTO_SIZES`. Renderer: `SampleBento.web.tsx`, one tree for every width so `BentoReveal` gets one element per module.

B1, home (dominant: Soft Forms room):

| Module | Span | Content | Action | Phone order |
| --- | --- | --- | --- | --- |
| room (dominant) | 7 × 2 | Arc sofa lifestyle | Open the Soft Forms collection | 1 |
| cloth | 5 × 1 | Sage wool macro | See the Cove Loveseat | 2 |
| daybed | 5 × 1 | Drift Daybed lifestyle | See the Drift Daybed | 3 |
| walnut | 4 × 1 | Walnut macro | Open the Walnut Line collection | 5 |
| stone | 8 × 1 | Dining hero | See the Terra Dining Table | 4 |

B2, collection (dominant: the collection room with the designer note):

| Module | Span | Content | Action | Phone order |
| --- | --- | --- | --- | --- |
| note (dominant) | 8 × 2 | First piece's room photograph, collection name, designer note | See the first piece | 1 |
| cloth | 4 × 1 | The collection's most used material, macro | See the piece photographed in it | 2 |
| second | 4 × 1 | Second piece's packshot | See it | 3 |
| third | 8 × 1 | Third piece's room photograph | See it | 5 |
| other-cloth | 4 × 1 | The second most used material | See the piece photographed in it | 4 |

## Motion

All through `@acme/ui/motion-recipes` (Kinetrell); no `gsap` or `lenis` import in feature code.

| Moment | Recipe (export) | Where |
| --- | --- | --- |
| Smooth scroll | `SmoothScrollArea` in document mode (new `scroller` prop, `SmoothScroll.web.tsx`) | The frame (`parts.web.tsx:SampleBookFrame`) |
| Cover scrub | `ScrollHero` | Home cover: the cloth drifts and pushes in, the label lifts away |
| Cloth and piece turn | `SwatchCrossfade` | Home cover (tabs), home book (scroll), product plate (cloth rows), collection band (filter) |
| Bento entrance | `BentoReveal`, `BentoRevealItem` | B1, B2 |
| Photograph reveal | `ImageReveal` | Home delivery photograph, product room photograph (never the LCP image) |
| Add to bag | `AddToBagOrigin`, `BagCountAnchor`, `BagTravelLayer` | Product buy row, masthead count, frame |

## Signature: the page turns to the cloth

Trigger: on the cover, pointing at, focusing or pressing a tab in the index; in the book, scrolling a page across the middle of the screen. Grammar tokens from `@acme/theme` `kineticMotion` through `grammar.ts:swatchCrossfadeMotion` and `scrollHeroMotion`.

| Frame | What moves | Token |
| --- | --- | --- |
| 0 | The tab is pulled out of the stack (static offset, no tween); the label's cloth name and spec line change in place | none |
| 0 to `duration.quick` | The new cloth photograph fades in over the old at full bleed; the packshot plate fades to the piece photographed in that cloth | `swatch-crossfade`: `duration.quick`, `ease.move` |
| Scroll, cover range | Cloth drifts down by `parallax.hero` and pushes in to `scale.heroPush`; the label lifts by `distance.lift` and fades | `scroll-hero`: `ease.scrub`, `scrub` |
| Scroll, the book | Each page crossing the reading line (the middle tenth of the viewport) turns the sticky plate: cloth square and packshot crossfade together | `swatch-crossfade` |

Reduced motion: no Lenis (native scroll), the cover rests on its first frame (`reducedRest['scroll-hero'] = 'pause'`), the crossfade settles in one frame (`finish`), so a tab or a page swaps cloth and piece instantly with no travel.

Pinned length: the book's sticky plate holds for ten pages of about a fifth of a viewport each, under two viewport heights (GRAMMAR.md limit 2.5).

## Scan

Web Designer Pro `shoot.mjs`: no FAIL on any of the 18 captures (3 screens, 3 widths, light and dark). Warns, each answered:

- "No action in the first screen" (home at 320 and 390, collection at every width): the home cover's action is inside the scrolled `ScrollHero` copy layer and does sit in the first 390 × 844 screen (`home-light/390.png`, "See the Cove Loveseat"); the collection's first screen is the name and the B2 lead photograph with its text link. A filled action there would be a second filled button for the same destination.
- "Split hero" at 1440 on home: the scan reads the cover as headline on one side and picture on the other. The cloth is the full-bleed ground under both; the packshot plate (`data-wd-float`) crosses the label's top edge and the selected tab crosses the index column. Deliberate.
- "Control label wraps" on the product page at 320 ("Terracotta velvet"): a two-line row inside a 56px target, which the scan calls acceptable at 320.

## Not verified

- Native: these are web-only labs screens (`.web.tsx`); the theme variant has no native emission. Per R3 no simulator was run.
- Add to bag against Medusa's cart from port 3201 was not exercised in the captures.
