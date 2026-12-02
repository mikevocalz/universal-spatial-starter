# Track delivery: copy

Source: `ordersCopy` in `packages/app/storefront/copy/orders.ts`. Strings stay there until W6 moves them to Payload (DECISIONS.md, ui-web-purchase).

| Key | String |
|---|---|
| `trackTitle` | Track delivery |
| `emptyTrackHeading` / `emptyTrackBody` | Nothing on its way / Orders being made or delivered show here. |
| `shopAction` | Browse the shop |
| `trackerLabel(n)` (new) | Delivery progress for order <n> |
| `trackerSteps` (new) | Order placed / Packed / On its way / Delivered |
| `trackerPlacedNote` (new) | Your piece is being made or prepared in the workshop. |
| `trackerPackedNote` (new) | Packed and waiting for the carrier. |
| `trackerShippedNote` (new) | With the carrier. The tracking number is below. |
| `trackerDeliveredNote` (new) | Delivered to your address. |
| `shipmentShipped(d)` / `shipmentDelivered(d)` / `shipmentPacked` | Shipped <d> / Delivered <d> / Packed, waiting for the carrier |
| `trackingNumber(n)` / `trackingLink(n)` | Tracking <n> / Track shipment <n> |
| `order(n)`, `placedOn(d)`, `quantity(n)` | Order <n>, Placed <d>, Quantity <n> |

Signed-out, loading and error strings as in `orders/04-copy.md`. Status labels (`ordersCopy.status`, keyed by Medusa's `fulfillment_status`): Being prepared (`pending`, `not_fulfilled`), Partly on its way, Packed for delivery, Partly shipped, On its way, Partly delivered, Delivered, Cancelled. The key is Medusa data; the label is copy.

## Overlap to watch

The status label "Packed for delivery" and the stop "Packed" say the same thing in two words; the shipment line "Packed, waiting for the carrier" repeats the packed note. Flagged for the W6 copy lane, not changed here.

## Voice check

Sentence case, no exclamation marks, none of "elevate / seamless / curated" (COPY.md voice rules): pass by reading every row above.
