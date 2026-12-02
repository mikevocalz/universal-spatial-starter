# My orders: handoff

Route `/orders`.

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Measure width (36rem). Cards in a `role="list"` column, `gap-5`.

## Card anatomy (`OrderCard`)

Kit `Card size="md" gap-5`, labelled by its `h2`.
1. Header row, `flex-row flex-wrap justify-between`: left = `StatusLine` (StatusDot `ink`, `success` for delivered, `neutral` for cancelled, plus `text-sm font-semibold` label), `h2` "Order <n>" (`font-display text-xl`), "Placed <date>"; right = `Amount` total `text-lg font-semibold`.
2. `ItemLines`: hairline, then each piece with `LineThumbnail size="sm"`, title, "<variant> · Quantity <n>".
3. `TextAction` "View details for order <n>" → `/orders/<id>`.
4. Polite live region (`empty:hidden`) for notices.

## Tokens

`surface-raised`, `border`, `text`, `text-muted`, StatusDot tones (`text`, `success`, `text-muted`), `rounded-media`, `focus`.

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Signed out | `StateBlock` "Sign in to see your orders" | `ActionLink` "Sign in" |
| Session pending, or reading | `LinesSkeleton` "Loading your orders" | none |
| Error (offline reads the same) | `StateBlock` "Your orders did not load" | Button "Try again" |
| Empty | `StateBlock` "No orders yet" | `ActionLink` "Browse the shop" |
| Populated | one card per order | none: every card's exit is a text link |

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

## Captures

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence. `orders--signed-in--*` shows the four real orders.

## Note

Signed-in reads failed with 401 before this lane (W0 BEFORE `orders--signed-in--390--light.png`): the first `GET /store/orders` left before the shell set `setCommerceSignedIn(true)`. `OrdersScreen` now sets it before reading (DECISIONS.md, ui-web-purchase).

## After critique rounds 1 and 2

- Status vocabulary: Being prepared, Packed, On its way, Delivered (`ordersCopy.status`), the same words as the tracker stops.
- Lines carry the swatch chip and the `MATERIALS` name; a piece with no packshot shows its swatch instead of an empty tile.
