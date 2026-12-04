# Native register: research

Who: showroom staff on an iPad on the counter or a phone on the floor, ringing up furniture, samples and event add-ons for a customer who is standing in front of them. The register is used in bursts, often one-handed, with a customer watching the total.

What they need from the screen, in order of the sale:

1. Get in fast: email and password, then a location they already know.
2. Find the item: scan the tag, or type part of the name or SKU.
3. Check the cart against what the customer expects: lines, quantity, promo, total with tax.
4. Take the money the way the customer wants, and see plainly when a way to pay is not available here.
5. Hand over change or a receipt, then start the next sale.
6. Open and close the drawer, and find a past sale to refund.

## Shipped apps studied (Mobbin, iOS)

| App | Screen | What we take | What we leave |
|---|---|---|---|
| IKEA, in-store bag | https://mobbin.com/screens/d8da8bd7-7702-4cb0-9964-2882f9a27b07 | A scan button next to the one primary action; the quantity stepper with − and + around a plain number; a single full-width checkout button at the bottom. | The round floating scan button: our scanner is a keyboard-wedge device, so the code field itself is the scan target. |
| Square Point of Sale, item grid and Charge | https://mobbin.com/screens/8acf34b5-ee7f-4224-91c8-e4425e728680 | Catalog on the left, cart on the right on a tablet; the Charge button carries the amount. | The coloured tile grid: ATELIER lists items as rows with price and stock, which reads faster for a furniture catalog with long names. |
| Square Virtual Terminal, take payment | https://mobbin.com/screens/481c9ec3-7492-47b5-b73f-aa81a61be9b1 , https://mobbin.com/screens/5b16b072-e8c7-4b67-b72b-1b6ad90e4f45 | One sheet that lists every way to pay, with the ones that do not apply shown but disabled. | Card entry on the device: native card entry waits for the Mobile Payments SDK adapter. |
| Square Go, service picker sheet | https://mobbin.com/screens/2d58dfb9-0a43-40f8-81a6-b782522cd92b | A sheet with a clear question as its heading and one action at the bottom, disabled until a choice is made. | Checkbox multi-select: one tender per sale here (split tender stays on the web register). |
| Shopify POS, register sessions | https://mobbin.com/screens/1fa59dcd-d522-44e3-a2dc-ebdbbb485a80 | Cash at open and at close, and the discrepancy shown as a number the server computed. | |
| Shopify POS, roles and permissions | https://mobbin.com/screens/df1520ab-92f1-4373-aa13-9b5e771e4f73 | Actions the role cannot take are absent (refund) or explained (cash), never silently broken. | |
| Shopify POS, locations | https://mobbin.com/screens/0840b7b3-453d-40af-bd6c-40d64db49952 | A location is chosen before anything is sold. | A picker of named locations: no POS route lists locations yet, so we take the ID (see "Gaps"). |
| Trainline, business sign-in | https://mobbin.com/screens/b024bbcf-5154-47a9-a636-84c3b86fc0c0 | Work email and password with one primary button; nothing else competes. | Social and SSO buttons: Medusa staff accounts use email and password only. |
| Venmo, payment detail | https://mobbin.com/screens/80c8bbb6-33be-41b2-9d0b-15e811d70add | Receipt as a key and value list: status, method with card brand and last four, time. | |
| Swiggy, paid order | https://mobbin.com/screens/4f9468e2-de48-4b6c-b18a-570e6de9a618 | Subtotal, discount and total as aligned rows, total set heavier. | Green promotional callout. |

Toast POS is not in Mobbin's index (the search returned no Toast screens), so it is not cited.

## Findings that shaped the design

- **The total is the anchor.** Every POS studied repeats the amount on the primary button ("Charge $49.00"). Staff read it aloud to the customer. Our Charge button carries the Medusa total.
- **Disabled, with a reason, beats hidden** for ways to pay. Staff otherwise assume the app is broken. Every tender row shows its reason from `copy.ts` (`tenderReason`): card and gift card read "Not available on this device" on native.
- **The scanner is a keyboard.** Bluetooth and USB scanners type the code and press return. A focused text field with `onSubmitEditing` covers both the scanner and a typed SKU, with no camera code.
- **Waiting is a state of its own.** Square Terminal payments take 10 to 60 seconds. The register shows a dedicated waiting panel with the amount, an automatic check every 3 seconds, "Check now" and "Cancel payment".
- **Nothing reads as paid until the server says so.** The paid panel appears only when the checkout Medusa returns is `paid` or `completed` (`saleStatusOf` in the core store).

## Gaps found while designing

- No route lists the merchant's Square locations to POS staff. The register asks for the location ID and keeps it in memory for the session.
- No camera barcode scanner exists in the app (`packages/camera` has object detection only). Camera scanning waits for a scanner component.
- The native Mobile Payments SDK adapter is built in another branch. Until it lands, "Card reader" shows as not available on this device; Tap to Pay is never shown as working.
