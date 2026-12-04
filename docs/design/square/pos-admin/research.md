# Point of Sale, admin sections: research

Covers the sections of `/app/point-of-sale` that are not the register: Transactions (history, refunds, exchanges), Registers & cash drawers, Devices and Staff.

## Who uses it

**A manager closing the drawer at the end of a showroom day.** Counts the cash in the drawer, types the count, and reads the variance the server works out (counted minus expected). Needs to see why expected cash is what it is: opening float, cash sales, paid in, paid out, change given and cash refunds, each from the server. Also handles returns: finds the sale, refunds part or all of it with a reason, and for an exchange starts a new sale for the same customer.

**A cashier mid-shift** uses Registers for paid in / paid out (petty cash for a delivery tip, a float top-up) and Transactions to look up a sale a customer asks about. A cashier cannot refund; the Refund action shows why.

**An owner or manager** assigns POS roles in Staff. Only `manage_staff` sees the list.

## Shipped references (Mobbin)

| App | Screen | What we took |
|---|---|---|
| Fresha | [Close register: expected, counted, difference per payment type](https://mobbin.com/screens/3bd9a162-9bf0-4bb8-bbb8-43a223af36b5) | Expected, counted and difference side by side, with the one editable field (cash counted) inline. Our version has cash only, because card, gift card and Terminal payments do not sit in the drawer. |
| Shopify POS | [Register sessions with cash at open and close, discrepancy](https://mobbin.com/screens/1fa59dcd-d522-44e3-a2dc-ebdbbb485a80) | Session history as a table of opened / closed / float / counted / variance. |
| Xero | [Add cash in or out](https://mobbin.com/screens/9664d069-3e55-4813-a9ab-259321f7f738) | Paid in vs paid out as a two-option choice above one amount and one description field. |
| Stripe Dashboard | [Refund payment: amount, reason, note](https://mobbin.com/screens/10f3094f-00b4-466e-9a2a-1d06651f1123) | Amount prefilled with the full amount and editable, reason required before the button enables. |
| Sweatpals (events POS) | [Refund selected orders confirmation](https://mobbin.com/screens/0e833b91-9279-4b10-9500-0245f055a02e) | The confirm button names the action and the count ("Refund 2 orders"), and says it cannot be undone. |
| Shopify | [Orders with Paid / Partially refunded chips](https://mobbin.com/screens/ff016813-d7d7-4e02-b27d-4170390b6225) | Status as a word on a chip in the list. |
| Square Dashboard | [Home](https://mobbin.com/screens/e4e90484-6276-486d-ae53-f5584f440bd1), [locations](https://mobbin.com/screens/08c89fa2-5d67-4a1a-9c34-eb30557a1e19), [sales](https://mobbin.com/screens/d8598065-f6d7-4c60-89c9-bcec9b1f3c51) | Square's own drawers and devices are listed read-only next to ours, labelled as Square's. |
| Stripe Workbench | [Integration health](https://mobbin.com/screens/a14144e6-2127-44f1-b498-50124a1e114c) | A connection banner at the top that names the environment (Sandbox). |

Toast POS is not in Mobbin's index; Clover and Lightspeed returned no web back-office screens for these queries.

## Decisions

- **Variance is the server's number.** The close form sends `counted_cash_minor`; the closed session that comes back carries `variance`. The screen never subtracts.
- **Refund by amount.** The contract refunds an amount spread over the checkout's payments (`SquarePosRefundRequest`); it has no per-line refund. Exchange is therefore "refund the returned amount, then start a new sale for the same customer" (handoff.md, Exchange).
- **Square drawer shifts are read only** and appear only when `cash_drawer_shifts` is enabled; otherwise the capability state says why.
- **Staff roles are a select per person**, with "Remove POS access" as a separate, confirmed action.
