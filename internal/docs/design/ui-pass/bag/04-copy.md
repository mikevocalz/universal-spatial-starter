# Bag: copy

Source: `bagCopy` in `packages/app/storefront/copy/bag.ts`. The strings stay in this module until W6 moves them into the `bag` Payload global (DECISIONS.md, ui-web-purchase, last row). No string changed in this lane.

| Key | String | Where |
|---|---|---|
| `heading` | Your bag | H1, page title |
| `countOne` / `countMany(n)` | 1 piece / <n> pieces | Above the lines |
| `materialLabel` | Material | Not shown on the bag line since round 3: the line names the material alone ("Ivory bouclé", from `MATERIALS`) beside its swatch chip; kept for the labs bag |
| `unitPrice` (new) | "<price> each" | Under a line total when the quantity is above 1; the price is Medusa's `unit_price` |
| `quantityLabel` | Quantity | Stepper group name, "Quantity, <title>" |
| `decrease` / `increase` | One fewer / One more | Stepper button names, "One fewer: <title>" |
| `remove` | Remove | Text link on a line |
| `removeLine(title)` | Remove <title> from your bag | Its accessible name |
| `summaryHeading` | Summary | H2 in the card, `Aside` label |
| `subtotal` | Subtotal | Summary row |
| `discount` | Discount | Summary row, only when Medusa sends a discount |
| `delivery` / `deliveryValue` | Delivery / Priced at checkout | Summary row |
| `tax` / `taxValue` | Tax / Calculated at checkout | Summary row |
| `subtotalAfterDiscount` | Total before delivery and tax | Strong row |
| `checkout` | Continue to checkout | The solid action |
| `updating` | Updating your bag | Live region |
| `loading` | Loading your bag | Skeleton status |
| `emptyHeading` / `emptyBody` | Your bag is empty / Pieces you add stay in your bag on this device, and in your account once you sign in. | Empty state |
| `rootEmptyAction` | Browse the shop | Empty state action |
| `loadFailedHeading` / `loadFailedBody` | Your bag did not load / Your pieces are still in it. Check your connection and try again. | Error state |
| `retry` | Try again | Error action |
| `changeFailed` | That change did not go through. Your bag is as it was. | After a failed quantity or remove |

## Data, not copy

Product titles, variant titles ("Ivory boucle", "Cognac leather"), line totals, subtotal and pieces total come from Medusa. Medusa's own refusal text (`error.kind === 'refused'`, for example stock gone) is shown as sent.

## Checks

Sentence case, no exclamation marks, no "elevate / seamless / curated" (COPY.md voice rules): pass by reading. Unused here: `emptyAction`, `checkoutNote`, `rootPricesNote` (labs bag only).

## Round 4 keys

| Key | String | Where |
|---|---|---|
| `materialsHeading` (new) | Materials in this bag | Sample card at the top of the summary |
| `subtotalAfterDiscount` | Total before delivery and tax | Also the label in the phone checkout bar |
