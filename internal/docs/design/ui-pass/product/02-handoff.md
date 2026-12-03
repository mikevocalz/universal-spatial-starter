# Product: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/roots/ProductScreen.tsx` (`WebProductBody`, `BuyBox`, `PriceLine`, `StockLine`, `OptionPicker`), `WishlistToggle.tsx`, `packages/ui/Lightbox.tsx`, `packages/app/content/ModelStage.tsx`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

Container `mx-auto max-w-[88rem] px-4 md:px-10 pt-5 md:pt-8 pb-20`, `gap-10 md:gap-14`. Body grid `grid-cols-1 gap-6`; from `lg` `grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-12`.

| Width | Order | Gallery | Buy box |
|---|---|---|---|
| 320 / 375 | back link, title, gallery, buy box, model, sections | lead `aspect-[4/5]`, thumbnails `w-16` wrap | full width under the gallery, `border-t pt-5` |
| 768 | as 320, wider gutter `md:px-10` | thumbnails `md:w-20`, swatch sample `md:w-28` | full width |
| 1024 | title col 2 row 1; gallery col 1 rows 1-2; buy box col 2 row 2 | lead `max-h-[44rem]` | right column |
| 1440 | as 1024, container capped at 88rem | as 1024 | as 1024 |

Lightbox frame: `fitFrame(area, viewport, photo)` gives the largest box at the photo's proportions inside `area` = safe insets + 72 top, + 88 bottom and + 80 each side with more than one photo (+ 24 / + 16 with one).

## Tokens

`bg`, `text`, `text-muted`, `border` (section rules), `surface-raised` (swatch chip rest), `surface-sunken` (photo wells, thumbnail selected), `accent` (selected thumbnail edge, current Lightbox pip), `cta` / `on-cta` (Add to bag), `danger` (ErrorMessage), `focus`; radius `rounded-media` (photos, gallery `Pressable`), `rounded-control` (chips, buttons, select), `rounded-sm` (chip photo), `rounded-surface` (SceneFrame, Lightbox frame).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Back | `LinkButton` | `variant="link" size="sm"`, `entryPath('shop')` |
| Lead photo | `Pressable` > `StorefrontMediaMotion mode="gallery"` > `Photo` | `rounded-media ${FOCUS_RING}`, `aria-label={galleryEnlarge(n)}`, `priority` on photo 1 |
| Swatch sample | `View` + `Photo` | `SWATCH_CHIP.base` + `.rest`, `alt=""` |
| Thumbnails | `Pressable` + `Photo` | `SWATCH_CHIP.base` + `.selected`/`.rest`, `aria-pressed` |
| Full screen | `Lightbox` | `images` as `LightboxImage` (`src`, `width`, `height`, `alt`) from `photoSize`; bare URL when Payload has no size |
| Options | `OptionPicker` (round 2) | `layout="list"`, one radio row per value, `preview` = swatch `Photo rounded={false}` in the kit 40px tile, chosen row in accent with a check |
| Add to bag | `Button` | solid, `size="lg"`, `fullWidth`, `disabled={!variant?.available}`, `loading={busy}` |
| View bag | `LinkButton` | `variant="link"` |
| Save | `WishlistToggle` (lazy) | `Pressable role="switch"` or sign-in `Link` |
| Model | `ModelStage` in `SceneFrame` | local `ACTION` links (Configure) |

## States

| State | Renders |
|---|---|
| Loading | `PageSkeleton` |
| Error / offline (read) | `LoadFailed` (`Button` solid retry) |
| Missing handle | `ProductMissing`: H2, body, `LinkButton` solid "Back to the shop" |
| No photographs | `P` `galleryUnavailable` in a `bg-surface-sunken` block |
| Populated | `WebProductBody` |
| Adding | `Button loading`, title `productCopy.adding` |
| Added | "Added to your bag" + "View bag" link, polite live region |
| Add failed / refused | `ErrorMessage`: Medusa's refusal message, else `productCopy.addFailed` |
| Variant unavailable / sold out / made to order | `Button` disabled (`DISABLED_FACE.solid`); `StockLine` text |
| No price | `priceMissing` |
| Signed-out (save) | `Link` "Sign in to save pieces" |
| Signed-in (save) | switch "Save to wishlist" / "Remove from wishlist" |

CTA for this view: "Add to bag" (`Button` solid, lg, full width). `ProductMissing` and `LoadFailed` each carry their own single solid button when they replace the body.

## Round 3: first screen, room section, signature

- First screen at 390: a sticky bar (`StickyBuyBar`, `lg:hidden`, `sticky bottom-0`, `surface-raised` with a `border` top rule) holds the live price and the solid Add to bag. The buy box's own button is hidden below `lg`, so the page keeps one solid action.
- Room section: "In the room", the gallery's first landscape photograph (by `photoSize`), cropped 3:2 at full content width, after the details.
- Signature (STORE-CONTRACT §6, Product row): the material sample sits on the packshot, now labelled with its name (`SWATCH_CHIP` tile, 1:1 photo, label). Storyboard for the Kinetrell lane: choosing a row crossfades the chip to the new cloth and settles it 8pt up into place (200 ms, emphasized); the label changes with it. Reduced motion: the chip swaps with no travel.
