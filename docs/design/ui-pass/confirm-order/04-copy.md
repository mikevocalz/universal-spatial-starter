# Order confirmation: copy

Source: `checkoutCopy` (`packages/app/storefront/copy/checkout.ts`). No string changed. Strings move to Payload in W6.

| Key | String | Where |
|---|---|---|
| `confirmedTitle` | Order placed | H1 when the order is known |
| `confirmStatusTitle` | Order confirmation | H1 while loading or missing |
| `confirmedHeading(n)` | Thank you. Order <n> is placed. | Card h2 |
| `confirmedBody(email)` | A confirmation is on its way to <email>. | Card body |
| `confirmedItems` | In this order | Line list label |
| `discount` / `delivery` / `tax` / `total` | Discount / Delivery / Tax / Total | Money rows |
| `confirmedOrders` | See your orders | Solid action |
| `confirmedShop` | Back to the shop | Text link |
| `placing` | Placing your order | Skeleton status |
| `confirmMissingHeading` | No recent order on this device | Missing state |
| `confirmMissingBody` | Orders placed while signed in are listed under My orders. | Missing state |
| `paymentReturnFailed` | The order was not placed after your bank confirmed the payment. Your bag is kept; open checkout to try again, or ask customer care. | Error |

Unused on this screen: `confirmedDelivery`.

## Data, not copy

Order display number, email, product and variant titles, quantities and every amount come from Medusa.

## Voice check

Sentence case, no exclamation marks, none of "elevate / seamless / curated" (COPY.md voice rules): pass by reading every row above.
