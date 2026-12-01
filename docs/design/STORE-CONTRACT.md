# Store contract: Index

The spec that storefront screens are built and critiqued against. Direction: Index (DIRECTIONS.md). Template: `atelier-designer-pro/references/store-contract.md`. Copy lives in `packages/app/storefront/copy/` (one module per screen) until W5 moves each object into its Payload global (`shop-home`, `product-page`, `bag`).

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
- Home: the rail is a radio group of all ten materials. Choosing one narrows the grid to pieces made in it and titles the grid "Pieces in <material>"; choosing it again, or "Show every piece", clears it.
- Product page: choosing a row moves the chip on the packshot to that cloth and names it in the caption. The packshot does not change, because the pack has one photographed finish per product; the caption says so. Never tint a photo to fake a fabric.
- Selected state: a 2px `accent-ink` border plus the bold name and "Selected" text, so it survives greyscale and High Contrast.
- Targets: rail tiles 112pt wide, rows 56pt tall, both above 44pt.
- The choice is carried into the bag line, where the chip crosses the thumbnail.
- To do with the real catalog (W5 and M5): keep the choice in the URL on web (`?material=`), show lead time per material, explain unavailable combinations, and offer a free sample beside the rows.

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
| B1 | Shop home, after the six pieces | Arc Modular Sofa lifestyle (Soft Forms) | Shipped in the Index home (`EditorialB1`, W1 part 4) |
| B2 | Collection landing | Collection hero with designer note | W5 |
| B3 | Product page, below the buy box | View in your room | W7, once a model is approved |
| B4 | `/spaces`, signed in, above the room list | The room you changed last, as its floor plan | Built: Payload page "spaces" |
| B5 | `/showroom`, above the room list | The first room in the merchandiser's order | Built: Payload page "showroom" |
| B6 | `/account`, signed in, above the details rows | Your current order and where it is | Built: Payload page "account" |
| B7 | `/studio-plus`, under the opening statement | The room editor, the thing Studio+ unlocks | Built (§5.4): Payload page "studio-plus" |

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

### B4 to B7

Defined 2026-12-01 by the `bento` lane, for the critic to review before any is built. The same four specs, with their sources, are `BENTO_DEFINITIONS` in `packages/ui/bento/rules.ts`; `packages/ui/bento/definitions.test.ts` runs each through `bentoProblems` and checks every span is a `BENTO_SIZES` entry an editor can pick. Each has five modules and packs as a two-row band (an 8 or 7 column lead beside a stacked pair) over a one-row band, the same skeleton as B1, so the register reads as one system across routes.

How each fits direction A, "Sample book" (`docs/design/directions/a.md` in the direction A clone, captures under `docs/evidence/REDESIGN/directions/a/`): photographs and plan drawings bleed to the module edge on the hairline grid with 1px gaps; a white label card (title in Anybody expanded 700, one line in Anybody, the action as an underlined text link) crosses each module's lower edge; dates, sizes, counts and prices sit in the card as a Plex Mono spec line. No radius, no shadow, no filled button inside a bento; the page's one filled action stays outside it.

Who fills what. Each route's bento is the first Bento block on the `pages` doc named for the route ("spaces", "showroom", "account", "studio-plus"), seeded by `packages/payload/src/seed/route-bentos.ts` and drawn by `packages/app/content/RouteBento.tsx`. Every row has a `source` (`BENTO_SOURCES` in `packages/ui/bento/rules.ts`). An `editorial` row draws its own `title`, `body` and `image` (required). Any other source fills the module from the read path in the tables below when the page is drawn (`packages/app/content/bento-sources.ts`); the row keeps the `title`, the `body` shown while the source has nothing, and the `action` used until the source names its own page (`/spaces/12`, `/showroom/the-terrace`, `/orders/order_…`). `showroom-room` and `showroom-piece` rows also set `sourcePosition`; a `product` row sets `product`. The block's save validation runs `bentoProblems` and `bentoSourceProblems`. Every price goes through `formatMoney`; the Studio+ price is the store's `priceString`, never computed.

A bound module has six states: loading (a sunken block under its title), ready, empty (the row's title and body, no photograph), signed out (a personal source with no session: "Sign in to see yours." and a sign-in action), offline and error (one line and a retry). When the lead module's source is empty the bento is not drawn and the route's own list or empty state carries the page; a missing module would break the tiling, so there is no partial version. Any other empty module keeps its place and shows the row's words. Rows are in desktop order; each row's optional `compactOrder` sets its phone position, and the seeded pages use the compact orders in the tables below.

#### 5.1 B4, Spaces

A signed-in visitor comes back to Spaces to keep working on a room (IKEA Kreativ in `docs/design/mobbin/spaces.md`: plan view, name, date and count per room). Lead: the last room they changed.

| Module | Span | Content and source | Action | Compact order |
| --- | --- | --- | --- | --- |
| Last room (dominant) | 8 × 2 | `listRooms()[0]` (`packages/app/spaces/rooms-client.ts`, sorted `-updatedAt`): name, `widthMm` × `depthMm`, placements drawn by `FloorPlan`, `updatedAt` | Open this room → `/spaces/[id]` | 1 |
| New room | 4 × 1 | Bento block row on `pages` "spaces" | Start a room → `/spaces/new` | 3 |
| Designer | 4 × 1 | `room-projects.sharedWithDesigner` on that room; next booked `startsAt` from `listMySlots()` (`packages/app/inbox/api.ts`) | Book a designer → `/consultations` | 4 |
| A piece in the room | 4 × 1 | `room-projects.placements[0].product`: `products.gallery[0].image`, `title`; price from Medusa `products.byHandle` | See the piece → `/products/[handle]` | 2 |
| Finished room | 8 × 1 | `fetchShowroom()[0]` (`packages/app/showroom/model.ts`): `showroom-rooms.hero`, `title` | Walk a finished room → `/showroom/[slug]` | 5 |

Shown only when signed in with at least one room. The room list below stays ruled rows. Adding a whole room to the bag stays a button in the room editor (`RoomEditorScreen.tsx`, `addRoomToBag`), since a module action is a link.

#### 5.2 B5, Showroom

The visitor wants to see pieces in a finished room and then go to the piece (In Common With, catalogue, in `docs/design/mobbin/showroom.md`: the room in use with the packshot and price beside it). Lead: the first room by `showroom-rooms.order`.

| Module | Span | Content and source | Action | Compact order |
| --- | --- | --- | --- | --- |
| Lead room (dominant) | 7 × 2 | `fetchShowroom()[0]`: `hero`, `title`, `summary` | Walk the room → `/showroom/[slug]` | 1 |
| Its first piece | 5 × 1 | `showroom-rooms.pieces[0]` of that room: `products.gallery[0].image`, `title`; price from `products.byHandle` | See the piece → `/products/[handle]` | 2 |
| Second room | 5 × 1 | `fetchShowroom()[1]`: `hero`, `title` | Walk the room → `/showroom/[slug]` | 3 |
| Third room | 4 × 1 | `fetchShowroom()[2]`: `hero`, `title` | Walk the room → `/showroom/[slug]` | 5 |
| Consultation | 8 × 1 | Bento block row on `pages` "showroom"; when signed in, the next open `startsAt` from `listOpenSlots()` | Book a consultation → `/consultations` | 4 |

Shown with three or more published rooms. The full room list follows as ruled rows. The consultation module is Samara's "not near a showroom?" fallback in this store's terms.

#### 5.3 B6, Account

A signed-in buyer of a made-to-order piece opens Account to find out where the order is. `docs/design/mobbin/account.md` asks for a quiet ledger with no loyalty tiles, so B6 holds only what the buyer owns or has booked, and Studio+ is one plain module. Lead: the newest order.

| Module | Span | Content and source | Action | Compact order |
| --- | --- | --- | --- | --- |
| Current order (dominant) | 8 × 2 | Medusa `orders.list()[0]` (`packages/commerce/storefront/client.ts`): `display_id`, `status`, `fulfillment_status`, `items[].thumbnail`, `total`; deliveries from `orders.status(id)` | See the order → `/orders/[id]` | 1 |
| Consultation | 4 × 1 | `listMySlots()`: next `startsAt`, `endsAt` | See your consultations → `/consultations` | 2 |
| Saved | 4 × 1 | `wishlists.items[].productId`; first packshot from Medusa `products.byIds` | See saved pieces → `/wishlist` | 3 |
| Rooms | 6 × 1 | `listRooms()`: count and the newest name | Open your rooms → `/spaces` | 4 |
| Studio+ | 6 × 1 | `useEntitlement('studio_plus')` (`packages/entitlements/src/hooks.ts`): `active`, `expiresAt`, `willRenew` | Manage Studio+ → `/account/membership` | 5 |

Shown only when signed in with at least one order. Sign-in, sign-up and the details and address rows are forms and stay out of it.

#### 5.4 B7, Studio+

The visitor is deciding whether to join, so the lead shows what membership unlocks (A24's benefit index driving one large picture, `docs/design/mobbin/membership.md`). Lead: the room editor, the first paid benefit in `membership-plans.features`.

| Module | Span | Content and source | Action | Compact order |
| --- | --- | --- | --- | --- |
| Room editor (dominant) | 8 × 2 | Bento block row on `pages` "studio-plus"; `membership-plans.features` ("Unlimited room projects") | Start a room → `/spaces/new` | 1 |
| Join | 4 × 1 | `membership-plans.name`; price is `offering.packages[].priceString` from `useMembership` (`packages/entitlements`) | Join Studio+ → `/account/membership/plans` | 2 |
| Lighting | 4 × 1 | Bento block row (the configurator's `lighting` gate) | Light a room by the hour → `/products/[handle]/configure` | 3 |
| Export | 4 × 1 | `membership-plans.features` ("Room project export"); Bento block row image | Open your rooms → `/spaces` | 5 |
| Step into a room | 8 × 1 | `fetchShowroom()`: first room with `showroom-rooms.premium` true; `hero`, `title` | Step into a room → `/showroom/[slug]` | 4 |

`/studio-plus` is a route in the registry (`status: 'live'`, drawer, Design services) on web and in the app (`packages/app/screens/membership/StudioPlusScreen.tsx`). It shows the opening statement from the page's hero, B7, the plan with the RevenueCat annual package's `priceString`, and the benefits list from the `membership-plans` record "studio-plus". Membership management stays at `/account/membership` and buying at `/account/membership/plans`, which a member's status screen and a purchase flow already own; B7 never goes on the plans page.

#### 5.5 Closed 2026-12-01

- Data-bound modules: the Bento block row `source`, `sourcePosition`, `product` and `compactOrder` fields, migration `packages/payload/src/migrations/20261201_120000_bento_sources.ts` (additive).
- Seeded `pages` docs "spaces" (B4), "showroom" (B5), "account" (B6) and "studio-plus" (B7).

## 6. Signature moments

Built by the motion lane (W1b, Kinetrell); storyboards only here.

| Screen | Signature |
| --- | --- |
| Home | Choosing a material: the tile's border draws in (120 ms, standard); cards leaving the grid fade out (200 ms), the rest close the gap (300 ms, emphasized); the grid heading changes in place. Reduced motion: the filtered grid appears in one frame. |
| Product page | Choosing a row: the chip on the packshot crossfades to the new cloth and settles 8pt up into place (200 ms, emphasized); the caption updates with it. Reduced motion: the chip swaps with no travel. |
| Showroom | W7 writes it; the rule is the same: the material, not the camera, is the moving part. |

## 7. States

| State | Product page | Bag |
| --- | --- | --- |
| Loading | Photos show their 16px blurred placeholder from the manifest; text is server-rendered | Server render shows the heading; lines arrive with the first quote; `aria-busy` while re-pricing, "Updating prices" in a live region |
| Empty | n/a | "Your bag is empty", why it might be (session-only bag), and "Browse the six lead pieces" |
| Error | Product not found: Next not-found | A failed quote keeps the lines and shows the last good subtotal (M5 adds the retry) |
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
