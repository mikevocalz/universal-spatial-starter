# Point of Sale, register: copy

Two sources. Shared strings live in `packages/commerce/square-pos/copy.ts` so the web register and the native staff app say the same thing; they are listed here and used as is, never redefined. Page strings live in `apps/medusa/src/admin/components/pos/pos-copy.ts`.

Rules: sentence case, plain verbs, the button names the action and the amount ("Charge $98.00"). A failure says what happened and what to do; anything that could have moved money says whether it did ("Nothing was charged").

## Shared (`copy.ts`, not forked)

| Key | Text |
|---|---|
| `TENDER_LABEL` | Card · Gift card · Cash · Square Terminal · Card reader |
| `tenderReason('no_permission')` | Your POS role cannot take payments. Ask a manager to change it. |
| `tenderReason('capability_off')` | Not enabled for this location. |
| `tenderReason('missing_scopes', [...])` | Reconnect Square and grant {scopes}. / Reconnect Square and grant the missing permissions. |
| `tenderReason('not_connected')` | Square is not connected for this business. |
| `tenderReason('no_device')` | No Square Terminal is paired with this location. |
| `tenderReason('register_closed')` | Open the register to take cash. |
| `tenderReason('web_payments_unconfigured')` | Card entry is not set up on this server. |
| `tenderReason('not_on_this_device')` | Not available on this device. |
| `errorMessage(code)` | invalid_input, not_found, not_connected, missing_permission, square_unavailable ("Square did not answer. Nothing was charged. Try again."), payment_declined ("The payment was declined. Ask for another way to pay."), conflict, amount_mismatch, out_of_stock, unsupported, forbidden ("Your POS role does not allow this. Ask a manager."), register_closed, unauthorized, network ("No connection to the store server. Nothing was charged. Check the network and try again."), unknown |
| `CHECKOUT_STATUS_LABEL` | Waiting for payment · Paid · Completed · Failed · Canceled · Partly refunded · Refunded |
| `formatMoney`, `parseMinor` | Amount display and typed-amount parsing |

## Page (`pos-copy.ts`)

| Where | Text |
|---|---|
| Sidebar, title | Point of Sale |
| Intro | Sell at the showroom counter, look up and refund sales, and run the cash drawer. Medusa prices every sale and Square takes the payment. |
| Chip | Sandbox |
| Header fields | Square location · Register · Use register · Your POS role: {Manager / Cashier / Viewer} |
| Session line | Register open since {time} · Register closed. Open it in Registers & cash drawers to take cash. · Register sessions are not enabled for this location. |
| Sections | Register · Transactions · Registers & cash drawers · Devices · Staff |
| Locations | Loading locations… · Locations did not load · No Square location is mapped yet / Map a Square location to a Medusa stock location in Square sync, then come back here. |
| Register load | Loading the register… · The register did not load · You have no POS role at this location / Ask a POS manager to give you a role in the Staff section. |
| Banners | Offline + `errorMessage('network')`, adding "A Square Terminal payment that already started keeps running on the device. Check the device when the connection returns." while one waits · Square is not connected + `errorMessage('not_connected')` |
| Items | Items · Scan or type a barcode / Press Enter to add it to the sale. · Search items / Title, SKU or barcode · Loading items… · No items at this location yet. · No items match "{query}". · No single item has the code {code}. Pick it from the list. · {n} in stock / Out of stock / Stock not tracked · No price at this location · Items did not load |
| Sale | Sale · Scan an item or pick one from the list to start a sale. · Updating the sale… · One fewer / One more {item} · Remove · Promo code · Apply · Your POS role cannot add promo codes. · Customer email / For the receipt and to link the sale to a customer. / On this sale: {email} · Save email · Subtotal · Discount · Tax · Total · Exchange for {email}. The email is added to this sale with the first item. |
| Payment | Payment · How the customer pays · Split payment · Charge {total} · Charging… · Loading card entry… · Card entry did not load · Cash handed over / Type the amount the customer gave you. The change comes back from the server. · That is less than the total. · Type an amount like 25 or 25.50. · Square Terminal · Payment not taken · Square's reason: {code} · The payment was canceled before it was taken. Nothing was charged. · No way to pay is available here. The reasons are listed above. |
| Split | Type how much each way pays. The parts must add up to the total exactly. · {Tender} amount · Cash handed over for the cash part · Remaining {amount} |
| Waiting | Waiting for {total} on {device}. · The customer pays on the Terminal. This screen checks with Square every 3 seconds. · Cancel payment · To stop it, cancel on the Terminal or ask a POS manager to cancel it here. |
| Receipt | Payment taken · {brand} ending {last4} · Cash handed over {amount} · Change due {amount} · Square receipt · Medusa order · Medusa is creating the order. · New sale |

## Choices

- "Charge {total}" over "Pay" or "Submit": it is the cashier's action, and the amount on the button is the last check before money moves.
- "Payment not taken" as the failure title: the cashier's question is "did it go through", and this answers it before the reason.
- "Cash handed over" over "Amount tendered": the word a person at the counter uses.
- "Your POS role" over "permission": staff know their role; they do not know permission names.
