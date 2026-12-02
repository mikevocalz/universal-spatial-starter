# Checkout: research

Method: no live sessions in this pass. Scenarios follow Erika Hall's "Just Enough Research"; checkout findings come from Baymard's checkout usability research (https://baymard.com/research/checkout-usability) and NN/g's e-commerce guidelines, read, not re-run. The design:user-research skill was loaded for the structure. Every assumption is unvalidated with shoppers: NOT VERIFIED.

## Who checks out

A buyer paying $1,490 to $5,390 for one or two pieces that arrive by carrier or by a white-glove crew. They check the total more than once and want to know when the piece arrives before they pay.

## Scenarios

1. First purchase as a guest: email and address, then a delivery choice, then pay. Needs: guest checkout first (Baymard: forced accounts drive abandonment), autofill on every field.
2. White-glove sofa to a walk-up: picks the crew option and a window held while paying. Needs: the hold length in words ("We hold the window for <n> minutes while you pay").
3. Comes back after a declined card: needs the cause in plain words, nothing charged, the form ready again.
4. Changes the address after choosing delivery: the "Change" link reopens that step only.

## Baymard findings applied

- Order summary always in view: summary card stays beside the steps from 1024 px and above them on phones.
- One open step at a time, earlier steps collapsed to their answer with a Change link.
- Inline field errors with focus moved to the first invalid field (`addressProblems`, `fields.current[first.key]?.focus()`).
- Delivery cost and tax shown from Medusa once the address is known; "Chosen in the delivery step" before.
- Promotion field present but quiet: an outline Apply, not a solid button, so it does not pull buyers away to hunt codes.

## Assumptions

- US-only delivery is stated once, under the address fields (`usOnly`).
- The phone field is labelled for the delivery crew, which tells the buyer why it is asked.

## Open questions

- Delivery instructions (stairs, lift, parking) per order: no Medusa field written by the storefront today.
- A stored address for signed-in buyers: not read by this screen.
