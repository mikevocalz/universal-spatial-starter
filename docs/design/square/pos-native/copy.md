# Native register: copy

Voice: the ATELIER deck (`docs/design/COPY.md`): plain, specific, sentence case, no exclamation marks. On a register the reader is a staff member with a customer waiting, so every message says what happened and what to do next, and every payment failure says whether money moved.

## Reused from `packages/commerce/square-pos/copy.ts`

Shared with the web register, so a failure reads the same on both:

- `TENDER_LABEL`: Card, Gift card, Cash, Square Terminal, Card reader.
- `tenderReason(block)`: the reason under a disabled way to pay. On native, card and gift card read "Not available on this device."; cash with a closed register reads "Open the register to take cash."; Terminal without a paired device reads "No Square Terminal is paired with this location."
- `errorMessage(code)`: every failed call. Payment failures say "Nothing was charged" where that is true (`network`, `square_unavailable`, `amount_mismatch`).
- `CHECKOUT_STATUS_LABEL`: the status badge in the sales list.
- `formatMoney`, `parseMinor`: every amount shown or typed.

## New strings (`packages/app/screens/pos/copy.ts`)

| Key | Copy | Why this wording |
|---|---|---|
| `config.unconfiguredTitle` | Store server not configured | Names the missing piece, not a code. |
| `config.unconfiguredDescription` | This build has no store server address. Set EXPO_PUBLIC_MEDUSA_BACKEND_URL and EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY, rebuild, then open the register again. | The reader of this state is a developer; exact variable names. |
| `signIn.heading` / `intro` | Staff sign-in / Sign in with your store staff account to sell and take payments. | Distinguishes it from the customer account sign-in. |
| `signIn.badCredentials` | That email and password do not match a staff account. Check them and try again. | Does not say which field was wrong. |
| `signIn.sessionEnded` | Your session ended. Sign in again. | Same text as `errorMessage('unauthorized')`. |
| `location.intro` | Enter the Square location ID this register sells from. It is listed in Square Dashboard under Locations. | Tells staff where to find the ID, since no picker exists yet. |
| `noRole.title` / `description` | No POS role at this location / You are signed in, but your account has no POS role here. Ask a manager to add you, or sign in with another account. | Separates "signed in" from "allowed to sell". |
| `scan.label` / `hint` | Scan or enter a code / Barcode or SKU. A scanner types here and adds the item. | Explains why the field is focused. |
| `scan.miss` | No single item matches {code}. Pick it from the list below. | "Single" covers both no match and several matches. |
| `search.noItems` | This location has no items yet. Add products in Medusa Admin. | Medusa owns the catalog. |
| `item.stock` | Stock not tracked / Out of stock / {n} in stock | |
| `cart.empty` | The cart is empty. Scan a code or pick an item to start a sale. | |
| `cart.charge` | Charge {total} | Matches Square's own button; staff read the amount aloud. |
| `tender.question` | How is the customer paying? | Sheet question in the customer's terms. |
| `tender.cashHint` | The store server works out the change. | The screen never computes change. |
| `tender.terminalSubmit` / `readerSubmit` | Send to Terminal / Take payment on this device | Verb first; says where the card goes. |
| `sale.awaitingDescription` | Ask the customer to follow the steps on the Terminal. This screen checks every 3 seconds. | Sets the expectation of a wait. |
| `sale.declinedTitle` | Payment not taken | Paired with `errorMessage`, which says why. |
| `sale.paidDescription` | {amount} received. Square confirmed the payment. | Only shown after the server verified the payment. |
| `sale.order` / `orderPending` | Medusa order / Being created | `paid` comes before `completed`. |
| `register.closedDescription` | Count the cash in the drawer and open the register to take cash. | |
| `register.varianceHint` | Counted cash minus expected cash, from the store server. | Defines the sign of the number. |
| `register.noCurrency` | The store currency is not known yet. Wait for the catalog to load, then try again. | The capabilities answer has no currency (see gaps). |
| `sales.refundAmountHint` | Leave empty to refund everything not refunded yet. | Matches the contract: omitted amount = full remaining. |
| `sales.reasonHint` | Shown on the Square refund. | |

The full list, including labels and button text, is the `posCopy` object in `copy.ts`.

## Localization notes

- Functions (`cart.charge`, `scan.miss`, `item.stock`) need the whole sentence with a placeholder when they move to Payload globals.
- Amounts come pre-formatted from `formatMoney` in the device locale; do not concatenate currency symbols in translations.
