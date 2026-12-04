# Point of Sale, register: critique

Reviewed after building, from the code (no browser run in this lane). Fixes listed as **Fixed** are in the code now.

## First impression

The page opens on the location and register, then the sale on the right and items on the left at desktop width. The one dark button is **Charge {total}**, which is where the eye should land once there is a cart. Before there is a cart the tender panel is absent, so nothing competes with the barcode field.

## Usability

| Finding | Severity | Result |
|---|---|---|
| After **New sale**, focus was sent to the barcode field inside the click handler, while that field was still disabled (it is locked during a paid sale). Focus was lost to `body`, so the next scan went nowhere | Critical | **Fixed**: an effect focuses the field when the sale returns to `idle`, after it is enabled |
| A Terminal checkout canceled before payment showed "The payment was declined" | Moderate | **Fixed**: canceled reads "The payment was canceled before it was taken. Nothing was charged." |
| Below 1024px the sale was moved above items with CSS `order`, so keyboard order and visual order disagreed on an iPad | Moderate | **Fixed**: Sale is first in the DOM; from 1024px grid placement moves it right. The remaining wide-screen mismatch is documented in accessibility.md |
| Tender radio rows were about 32px tall | Minor | **Fixed**: rows are `min-h-11` |
| The customer email field refilled itself with the saved email when cleared | Minor | **Fixed**: the field holds only what is typed; the saved email shows as the hint "On this sale: …" |
| Location select shows Square location ids, not names | Moderate | Open. No route returns location names to Medusa admin (contract gap, see report) |
| Register id is free text | Minor | Open. No list-registers route; the field defaults to `register-1` |

## Visual hierarchy

- Totals, prices and change due use tabular figures, so amounts line up down the cart and the receipt.
- Disabled tenders stay visible in grey with their reason in smaller text; enabled ones are base weight. A cashier can read why Card is off without opening anything.
- The receipt's total is the only `txt-xlarge-plus` number on the page.

## Consistency

Same tokens and pieces as the Square sync screen (cards, chips, buttons, focus ring). The local `pos-ui.tsx` repeats `sync-ui.tsx`; merging them is a follow-up once both changes land.

## What works

- Every unavailable tender names the server's reason, including the exact Square permissions to grant.
- No amount is computed in the browser except "Remaining" for a split, which is the cart's total minus what the cashier typed, and the server checks it again.
- A retry after a network or Square outage reuses the same idempotency key (shared store), so a double tap on Charge after a timeout cannot charge twice.

## Still to check on a device

Scanner latency with a real keyboard-wedge reader; Square's card iframe height inside the 24rem column; the Terminal wait with a paired Sandbox Terminal.
