# Bag: handoff

Route `/bag` → `BagScreen` (`packages/app/screens/roots/BagScreen.tsx`).

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Bag uses `wide` (`max-w-content-wide`, 72rem). Populated: `View gap-8 lg:flex-row lg:items-start lg:gap-12`; lines `lg:flex-1`, summary `SummaryAside` `lg:sticky lg:top-6 lg:basis-5/12`. Below 1024 the summary follows the lines.

## Tokens

`bg` page, `surface-raised` summary card, `border` hairlines between lines, `text` / `text-muted`, `cta` / `on-cta` on the one solid action, `border-strong` stepper edge, `surface-sunken` thumbnail well. Radius roles: `rounded-media` (10px) on the card and the 4:5 packshot, `rounded-control` (8px) on the stepper buttons and the action. Type: `font-display text-lg` line titles, `text-2xl font-semibold` pieces total, `tabular-nums lining-nums` on every amount.

## Components

| Component | From | Props |
|---|---|---|
| `LineThumbnail` | commerce `parts.tsx` | `handle`, `alt=""`; `Photo` 80×100 (`h-25 w-20`), 4:5 |
| `QuantityStepper` | `storefront/parts.tsx` | kit `IconButton variant="outline"` ×2 (44px), live quantity |
| `ChangeLink` | commerce `parts.tsx` | `LINK_TEXT` look on "Remove", `aria-label` = `removeLine(title)` |
| `SummaryAside` + `Block flush` + `SummaryRow` | commerce `parts.tsx` | kit `Card size="md"` in `Aside` |
| `ActionLink` | commerce `parts.tsx` | `href=entryPath('checkout')`, `fullWidth`, solid |
| `ErrorMessage` | `@acme/ui` | Medusa's refusal or `changeFailed` |
| `StateBlock` | commerce `parts.tsx` | kit `EmptyState art=MOTIF.empty titleLevel=2` + action |
| `LinesSkeleton` | commerce `parts.tsx` | kit `LoadingSkeleton` blocks in the line shape |

## States and the one solid action

| State | When | Shows | Solid action |
|---|---|---|---|
| Loading | `status` idle, or a cart id with no cart yet | `LinesSkeleton` "Loading your bag" | none |
| Error (offline reads the same) | no cart and `status === 'error'` | `StateBlock` "Your bag did not load" | Button "Try again" (`bagStore.load()`) |
| Empty | no cart or no items | `StateBlock` "Your bag is empty" | `ActionLink` "Browse the shop" |
| Populated | items | lines, piece count, summary | `ActionLink` "Continue to checkout" |
| Updating | `busy` | "Updating your bag" in a polite live region, list `aria-busy` | "Continue to checkout" |
| Change failed | `error` with a cart | `ErrorMessage` under the lines, last cart kept | "Continue to checkout" |
| Signed out | same as populated; the bag is device-held | as above | as above |

## Breakpoints

| Width | Layout |
|---|---|
| 320 | One column, `px-4`. NOT VERIFIED: the sweep shoots 390, 768 and 1440 only |
| 375 | One column, `px-4`. NOT VERIFIED: same reason |
| 390 | One column, `px-4` (captured) |
| 768 | One column, `md:px-10` (captured) |
| 1024 | `lg:` rules start here. NOT VERIFIED: no 1024 capture; the classes are the same as at 1440 |
| 1440 | `lg:` layout inside the max width (captured) |
| Fold, folded | The phone layout: a folded cover screen is under 768 wide |
| Fold, open | The 768 layout: an open inner screen sits between `md` and `lg`. NOT VERIFIED on a device (devices run in W7) |

## Motion

`EmptyState` enters with the kit `FadeIn` / `ScaleIn` (Kinetrell recipes, reduced sibling under reduced motion). Nothing else moves.

## Captures

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence.

## After critique rounds 1 and 2

- `LineThumbnail` takes `variantTitle`: the chosen material's swatch (`swatchImage`, 1:1, `rounded-sm`, 2px `bg` edge) crosses the packshot's lower-right corner; a piece with no packshot shows its swatch in the 4:5 slot.
- The line names the material alone ("Ivory bouclé", `materialName` from `MATERIALS`); a line with quantity above 1 shows "<unit price> each" under its total (Medusa `unit_price`).
- Summary: "Total before delivery and tax"; delivery row "Priced at checkout".

## Round 4: the signature

Material-first lines. Each line opens with the material (the 24 px swatch crossing the 112 x 140 packshot, then the name above the product title), because at ATELIER the material is the choice the shopper made and the one a wrong order gets wrong. The summary card opens on "Materials in this bag": one 64 px swatch per material the lines hold, named, like cuttings stapled to an order.

Below 1024 px a bar sticks to the foot of the screen with Medusa's pieces total and "Continue to checkout", the view's one solid action; the summary's action shows only from 1024 px.

Motion storyboard for the Kinetrell lane (not built here): trigger, a quantity change or removal Medusa confirms. Frames: the line's swatch chip scales 1 to 1.08 and back (140 ms out, 180 ms back, standard ease) and the sample card's matching swatch does the same 40 ms later, tying the two. Removal: the line collapses its height over 220 ms (decelerate) and its swatch leaves the sample card when no other line holds that material. Reduced motion: the end state, no scale, no collapse.
