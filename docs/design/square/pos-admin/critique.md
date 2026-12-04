# Point of Sale, admin sections: critique

Reviewed after building, from the code. No browser run in this lane.

## Usability

| Finding | Severity | Result |
|---|---|---|
| Refund reason error showed as soon as the form opened | Moderate | **Fixed**: shown only after a submit attempt (`refundReasonTouched`) |
| Editing the refund after a network failure reused the old idempotency key, which would have replayed the first request's amount | Critical | **Fixed**: any edit clears the key; only an unchanged retry after `network`, `square_unavailable` or `unknown` reuses it |
| The refund success amount was kept as a string of minor units | Minor | **Fixed**: kept as `MoneyMinor` and formatted with `formatMoney` |
| Sale detail cannot list earlier refunds, only those made on this page | Moderate | Open. The contract has no `GET /checkouts/:id/refunds`; the detail shows the server's `refunded` total |
| Exchange cannot pick the returned lines | Moderate | Open. Refund by amount, with the sold items and their totals shown beside the form; new sale prefilled with the customer email |
| Staff can only change people who already have a role | Moderate | Open. There is no route listing admin users without a POS role, so there is nothing to pick from |

## Visual hierarchy

Drawer: the six numbers that make up expected cash, then **Expected in drawer** in the strong row, then the variance chip after close. The manager reads top to bottom and ends on the number they care about.

## Consistency

Status chips use one tone map for checkouts everywhere (list and detail). Destructive actions (Refund, Remove access) use the danger button; nothing else does.

## What works

- Variance comes from the closed session the server returns; the screen never subtracts counted from expected.
- Role gates are visible as sentences ("Your POS role cannot refund. Ask a POS manager.") instead of hidden buttons, and the server enforces the same rules.
- Square's own drawer shifts are labelled as separate, read-only, and appear only when the merchant granted cash drawer access.
