# My orders: copy

Source: `ordersCopy` in `packages/app/storefront/copy/orders.ts`. Strings stay there until W6 moves them to Payload (DECISIONS.md, ui-web-purchase).

| Key | String |
|---|---|
| `ordersTitle` | My orders |
| `order(n)` | Order <n> |
| `placedOn(date)` | Placed <date> |
| `quantity(n)` | Quantity <n> |
| `viewDetails(n)` | View details for order <n> |
| `loading` | Loading your orders |
| `signedOutHeading` / `signedOutBody` / `signIn` | Sign in to see your orders / Orders placed while signed in are kept with your account. / Sign in |
| `loadFailedHeading` / `loadFailedBody` / `retry` | Your orders did not load / Check your connection and try again. / Try again |
| `emptyHeading` / `emptyBody` / `shopAction` | No orders yet / Pieces you order show here, with their delivery. / Browse the shop |

Status labels (`ordersCopy.status`, keyed by Medusa's `fulfillment_status`): Being prepared (`pending`, `not_fulfilled`), Partly on its way, Packed for delivery, Partly shipped, On its way, Partly delivered, Delivered, Cancelled. The key is Medusa data; the label is copy.

## Data, not copy

Order display numbers, dates (formatted `Nov 29, 2026`), product and variant titles, quantities, totals.

## Voice check

Sentence case, no exclamation marks, none of "elevate / seamless / curated" (COPY.md voice rules): pass by reading every row above.
