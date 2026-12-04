# Point of Sale, register: research

The register is the Medusa admin route `/app/point-of-sale`, section "Register". This file covers who uses it, what shipped POS apps do, and the decisions those references settled.

## Who uses it

**Cashier at the ATELIER showroom counter.** Sells furniture, objects and event add-ons to a customer standing at the desk. A sale is usually one to four lines, often a large item plus small add-ons. Works on a laptop or an iPad in landscape at the counter, with a USB or Bluetooth barcode scanner that types the code and presses Enter (keyboard wedge). Their job: find the item, take payment the way the customer wants, hand over a receipt, and be ready for the next person.

What goes wrong for them, in order of cost:
1. Charging twice, or charging when the screen said it failed. The register never shows "Paid" until Medusa's checkout says `paid` or `completed`, and a retry after a network or Square outage reuses the same idempotency key (the shared register store does this).
2. The customer walks away thinking they paid when a Square Terminal is still waiting. The awaiting state names the device and keeps checking every 3 seconds; it does not time out into a fake result.
3. Not knowing why "Card" is unavailable. Every unavailable tender shows the server's reason in words (copy.ts `tenderReason`), for example "Reconnect Square and grant PAYMENTS_WRITE."
4. Losing the network mid-sale. The offline banner says payment is paused and nothing was charged; the Charge button is disabled while offline.

**Role limits.** A `cashier` has `sell`, `register_open_close` and `cash_movement`. They cannot apply a promo code (`manual_discount`), cancel a waiting Terminal checkout (`void`) or refund. A `viewer` cannot sell. A staff member with no POS role sees only a "no POS role" state.

## Shipped references (Mobbin)

| App | Screen | What we took |
|---|---|---|
| Square POS (web onboarding demo) | [Item grid, cart, Charge button](https://mobbin.com/screens/8acf34b5-ee7f-4224-91c8-e4425e728680) | Items left, cart right, one primary button whose label carries the amount ("Charge $1.00"). |
| Square Virtual Terminal | [Take payment](https://mobbin.com/screens/481c9ec3-7492-47b5-b73f-aa81a61be9b1), [card entry](https://mobbin.com/screens/5b16b072-e8c7-4b67-b72b-1b6ad90e4f45) | Card fields come from Square's own hosted iframe; the page only places it. Our card form is the Web Payments SDK `card()` attached to a host element. |
| Fresha (web register) | [Add to cart with search and quick sale grid](https://mobbin.com/screens/45f24034-843e-467a-adf6-b4489e665a53) | Search field at the top of the item area, price under each tile, "Total / To pay" pinned above the pay button. |
| Shopify POS | [Add products with stock per variant](https://mobbin.com/screens/e5dabbff-f5ac-4c48-835e-a2838b816214) | Stock shown per variant next to price ("99 available", warning on 0). We show `available_quantity` from the catalog response. |
| Shopify POS | [Locations](https://mobbin.com/screens/0840b7b3-453d-40af-bd6c-40d64db49952), [roles](https://mobbin.com/screens/df1520ab-92f1-4373-aa13-9b5e771e4f73) | Location chosen first; what a role can do is decided per location. |
| Canva | [Checkout side panel with coupon and order summary](https://mobbin.com/screens/898a205c-2779-4264-b8b5-2c926176883b) | Promo code as a field plus "Apply" inside the summary, not a separate step. |
| IKEA, Woolworths | [Scan button in bag](https://mobbin.com/screens/d8da8bd7-7702-4cb0-9964-2882f9a27b07), [Scan&Go](https://mobbin.com/screens/e191e2f2-32ca-4ae3-a465-c2365a094e1d) | Scanning is an always-ready entry point, not a mode you switch into. |

Not indexed: Toast POS (no screens in Mobbin's index, see RECON.md), Clover and Lightspeed (no web register screens returned for these queries). We did not invent their patterns.

## Decisions

- **Barcode field focused on load, Enter adds.** A keyboard-wedge scanner types into whatever has focus; the barcode field takes focus when the register opens and again after "New sale". A miss shows the matching variants instead of guessing.
- **The cart is Medusa's cart.** Every line change, promo and email goes to the server and the screen shows what comes back: subtotal, discount, tax and total are never added up in the browser.
- **One tender panel, tenders listed by the server.** `store.tenderOptions('web')` decides which are on; the off ones stay visible with their reason so a cashier can tell a manager what to fix.
- **Split only when `canSplit()` is true.** The panel shows "Remaining" as the server total minus what the cashier typed, and Charge stays disabled until it is zero. The server checks the sum again.
- **Receipt view replaces the tender panel after payment,** with card brand and last 4, Square's receipt link and the Medusa order id, then one "New sale" button.

## What we could not research

No usability sessions with ATELIER staff were run. The first counter shift on Sandbox is the test: watch for scanner misses, the Terminal wait and how often "Remaining" confuses a split.
