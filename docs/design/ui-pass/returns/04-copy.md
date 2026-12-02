# Returns and exchanges: copy

Source: `ordersCopy` in `packages/app/storefront/copy/orders.ts`. Strings stay there until W6 moves them to Payload (DECISIONS.md, ui-web-purchase). New keys marked new.

| Key | String |
|---|---|
| `returnsTitle` | Returns and exchanges |
| `returnStart` (new) | Return this piece |
| `returnItem(title)` | Return <title> (accessible name of the button) |
| `returnPieces(n)` (new) | 1 piece can be returned / <n> pieces can be returned |
| `returnReasonLabel` (new) | Why are you sending it back? (optional) |
| `returnSubmit` (new) | Request the return |
| `returnRequesting` | Requesting the return |
| `returnCancel` (new) | Keep it |
| `returnRequested` | Return requested. We email a prepaid label to send it back. |
| `returnFailed` | The return was not requested. Try again, or ask customer care. |
| `returnsHeading` / `returnRow` / `returnStatus` | Returns / 1 piece · <status> / Requested, Received, … |
| `exchangesHeading` / `exchangeRow` | Exchanges / <title> × <n> |
| `exchangeNote` | To exchange a piece for another material, ask customer care; the exchange then shows here. |
| `emptyReturnsHeading` / `emptyReturnsBody` | Nothing to return / Pieces that have shipped can be returned from here. |
| `shopAction` | Browse the shop |

Signed-out, loading and error strings as in `orders/04-copy.md`. Status labels (`ordersCopy.status`, keyed by Medusa's `fulfillment_status`): Being prepared (`pending`, `not_fulfilled`), Partly on its way, Packed for delivery, Partly shipped, On its way, Partly delivered, Delivered, Cancelled. The key is Medusa data; the label is copy.

## Data, not copy

Return reason labels and descriptions are Medusa `return_reason` rows. In the lane's database copy: "Arrived damaged", "Not as described", "Does not fit the room", "Changed my mind" (admin data for the captures, not shipped strings).
