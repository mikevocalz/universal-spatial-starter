# Checkout: copy

Source: `checkoutCopy` in `packages/app/storefront/copy/checkout.ts`. Strings stay in this module until W6 moves them to Payload (DECISIONS.md, ui-web-purchase). No string changed in this lane; `edit` now also forms the accessible name "Change: <step heading>".

| Key | String |
|---|---|
| `title` | Checkout |
| `summaryHeading` | Order summary |
| `subtotal` / `discount` / `delivery` / `tax` / `total` | Subtotal / Discount / Delivery / Tax / Total |
| `deliveryPending` | Chosen in the delivery step |
| `edit` | Change |
| `contactHeading` / `contactBody` | Contact and delivery address / We send the order confirmation and delivery updates to this address. |
| `email`, `firstName`, `lastName` | Email, First name, Last name |
| `address1` / `address2` | Street address / Apartment, suite or floor (optional) |
| `city`, `state`, `postcode` | City, State, ZIP code |
| `phone` | Phone, for the delivery crew |
| `required(field)` | Enter your <field>. |
| `emailInvalid` / `postcodeInvalid` / `stateInvalid` | Enter an email address like name@example.com. / Enter a five-digit ZIP code. / Enter the two-letter state, like NY. |
| `usOnly` | ATELIER delivers in the contiguous United States. |
| `continueToDelivery` | Continue to delivery |
| `deliveryHeading` / `deliveryBody` | Delivery / Priced for your ZIP code. |
| `deliveryOptionsLabel` (new) | Choose how it arrives |
| `continueToPayment` (new) | Continue to payment |
| `promoOpen` / `promoClose` (new) | Add a promotion code / Close the promotion code |
| `summaryShow` / `summaryHide` (new) | Show the N pieces / Hide the pieces |
| `taxPending` (new) | After your address |
| `free` | Free |
| `whiteGloveSlotsHeading` / `whiteGloveSlotsBody(m)` | Choose a delivery window / We hold the window for <m> minutes while you pay. |
| `whiteGloveUnavailable(reason)` | <Medusa reason> Parcel delivery reaches you anywhere in the contiguous US. |
| `slotRemaining(n)` / `slotFull` / `slotHeld(when)` | 1 place left, <n> places left / Full / Held for you: <when> |
| `noOptions` | No delivery option reaches this address. Check the ZIP code, or ask customer care. |
| `promoHeading`, `promoLabel`, `promoApply` | Promotion code, Code, Apply |
| `promoApplied(code)` / `promoRemove(code)` | <code> applied / Remove <code> |
| `paymentHeading` / `paymentBody` | Payment / Card details go straight to Stripe. ATELIER never sees them. |
| `payWithCard`, `paymentLoading` | Pay securely, Opening the payment form |
| `testPayment` / `testPaymentNote` | Place test order / Test mode: the order is placed with Medusa’s test payment, and no card is charged. |
| `noPayment` | Payment is not set up on this store yet. Your bag is saved; try again later. |
| `placing`, `placeOrder`, `retryPayment` | Placing your order, Place order, Open the payment form again |
| `paymentFailed` | The payment did not go through. Nothing was charged. Check the card details or use another card. |
| `paidNotPlaced` | Your payment is authorised, but the order was not placed. Place it again; you will not be charged twice. |
| `failed` | That step did not go through. Check your connection and try again. |
| `emptyHeading` / `emptyBody` / `emptyAction` | Your bag is empty / Add a piece before checking out. / Browse the shop |

## Data, not copy

Shipping option names and descriptions, prices, window labels, Medusa's refusal sentences and the white-glove reason come from Medusa. Stripe's own field labels come from Stripe.

## Flags

`paidNotPlaced` uses "authorised" (British) while the rest of the deck is US English: left for the W6 copy lane, not changed here.
