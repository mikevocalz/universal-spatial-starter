# Order details: handoff

Route `/orders/[id]` (`apps/web/app/(shell)/orders/[id]/page.tsx`: static shell, order read in the browser with the owner's session).

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Measure width. `View gap-6` of three cards, then `TextAction`.

## Anatomy

1. Strip card: `H2` "Order N" (`text-2xl`, labels the card), then `DescriptionList` `flex-row flex-wrap gap-x-8 gap-y-4`, each pair `min-w-24`: Status (`StatusLine`), Placed, Total (`Amount font-semibold`). The number lives in the heading (critic round 1).
2. "In this order" card: `h2`, `ItemLines amounts`.
3. "Delivery" card: `h2`, `Tracker` (kit `Timeline`, 4 stops), `Shipments` (shipped/delivered date, tracking link when https), `AfterSales` (returns and exchanges).
4. `TextAction` "Back to my orders".

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Signed out | `StateBlock` "Sign in to see your orders" | `ActionLink` "Sign in" |
| Session pending, or reading | `LinesSkeleton` "Loading your orders" | none |
| Error (offline reads the same) | `StateBlock` "Your orders did not load" | Button "Try again" |
| Unknown or foreign id | `StateBlock` "Order not available" | `ActionLink` "Back to my orders" |
| Populated | the three cards | none |
| Cancelled | strip says Cancelled; tracker hidden | none |
| Status read failed | order shows without shipments and returns | none |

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

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence. `order-detail-{2,3,4,5}--signed-in--*` are the four real orders; `order-detail--*` uses a missing id.

## Note

Signed-in reads failed with 401 before this lane (W0 BEFORE `orders--signed-in--390--light.png`): the first `GET /store/orders` left before the shell set `setCommerceSignedIn(true)`. `OrdersScreen` now sets it before reading (DECISIONS.md, ui-web-purchase).

## After critique rounds 1 and 2

- Strip card opens on an "Order N" `h2`; the number cell is gone.
- Items card ends with Medusa's subtotal, delivery ("Free" at 0), tax and total rows.
- Delivery card opens with `DeliveryFacts`: "Delivering to" (Medusa `shipping_address`) and "Method" (`shipping_methods[0].name`), and ends with "Return a piece" (text link to `/returns`) once the order is delivered.
