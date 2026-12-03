# Order details: copy

Source: `ordersCopy` in `packages/app/storefront/copy/orders.ts`. Strings stay there until W6 moves them to Payload (DECISIONS.md, ui-web-purchase). New keys added in this lane are marked new.

| Key | String |
|---|---|
| `detailTitle` | Order details |
| `stripStatus` (new) | Status |
| `stripPlaced` (new) | Placed |
| `total` | Total |
| `itemsHeading` (new) | In this order |
| `deliveryHeading` (new) | Delivery |
| `trackerLabel(n)` (new) | Delivery progress for order <n> |
| `trackerSteps` (new) | Being prepared / Packed / On its way / Delivered |
| `trackerPlacedNote` (new) | We are preparing your piece in the workshop. |
| `trackerPackedNote` (new) | Packed and waiting for the carrier. |
| `trackerShippedNote` (new) | With the carrier. The tracking number is below. |
| `trackerDeliveredNote` (new) | Delivered to your address. |
| `shipmentShipped(d)` / `shipmentDelivered(d)` / `shipmentPacked` | Shipped <d> / Delivered <d> / Packed, waiting for the carrier |
| `trackingNumber(n)` / `trackingLink(n)` | Tracking <n> / Track shipment <n> |
| `returnsHeading` / `returnRow(n, status)` | Returns / 1 piece · <status> |
| `returnStatus` | Requested, Received, Partly received, Cancelled, Open |
| `exchangesHeading` / `exchangeRow(t, n)` | Exchanges / <title> × <n> |
| `unavailableHeading` / `unavailableBody` | Order not available / This order could not be found for your account. |
| `backToOrders` | Back to my orders |
| `quantity(n)` | Quantity <n> |

Signed-out, loading and error strings are the same as My orders (`orders/04-copy.md`). Status labels (`ordersCopy.status`, keyed by Medusa's `fulfillment_status`): Being prepared (`pending`, `not_fulfilled`), Partly on its way, Packed, Partly shipped, On its way, Partly delivered, Delivered, Cancelled. The key is Medusa data; the label is copy.

## Data, not copy

Dates, number, amounts, titles, carrier tracking numbers and URLs.

## Round 4 keys

| Key | String | Where |
|---|---|---|
| `windowBooked` / `windowHeld` (new) | Your white-glove delivery / Delivery window held for you | Delivery promise band, only when Medusa holds a white-glove booking for the order's cart |
| `windowValue` (new) | "<weekday>, <window>" | Window label from Medusa |
