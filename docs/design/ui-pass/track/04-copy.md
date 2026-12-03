# Track delivery: copy

Source: `ordersCopy` in `packages/app/storefront/copy/orders.ts`. Strings stay there until W6 moves them to Payload (DECISIONS.md, ui-web-purchase).

| Key | String |
|---|---|
| `trackTitle` | Track delivery |
| `emptyTrackHeading` / `emptyTrackBody` | Nothing on its way / Orders being made or delivered show here. |
| `shopAction` | Browse the shop |
| `trackerLabel(n)` (new) | Delivery progress for order <n> |
| `trackerSteps` (new) | Being prepared / Packed / On its way / Delivered |
| `trackerPlacedNote` (new) | We are preparing your piece in the workshop. |
| `trackerPackedNote` (new) | Packed and waiting for the carrier. |
| `trackerShippedNote` (new) | With the carrier. The tracking number is below. |
| `trackerDeliveredNote` (new) | Delivered to your address. |
| `shipmentShipped(d)` / `shipmentDelivered(d)` / `shipmentPacked` | Shipped <d> / Delivered <d> / Packed, waiting for the carrier |
| `trackingNumber(n)` / `trackingLink(n)` | Tracking <n> / Track shipment <n> |
| `order(n)`, `placedOn(d)`, `quantity(n)` | Order <n>, Placed <d>, Quantity <n> |

Signed-out, loading and error strings as in `orders/04-copy.md`. Status labels (`ordersCopy.status`, keyed by Medusa's `fulfillment_status`): Being prepared (`pending`, `not_fulfilled`), Partly on its way, Packed, Partly shipped, On its way, Partly delivered, Delivered, Cancelled. The key is Medusa data; the label is copy.

## Overlap to watch

The status label "Packed" and the stop "Packed" say the same thing in two words; the shipment line "Packed, waiting for the carrier" repeats the packed note. Flagged for the W6 copy lane, not changed here.

## Voice check

Sentence case, no exclamation marks, none of "elevate / seamless / curated" (COPY.md voice rules): pass by reading every row above.

## Round 4 keys

| Key | String | Where |
|---|---|---|
| `windowBooked` / `windowHeld` (new) | Your white-glove delivery / Delivery window held for you | Delivery promise band, only when Medusa holds a white-glove booking for the order's cart |
| `windowValue` (new) | "<weekday>, <window>" | Window label from Medusa |
