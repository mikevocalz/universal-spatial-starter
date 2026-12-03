# Order confirmation: research

Method: scenarios after Erika Hall's "Just Enough Research"; NN/g and Baymard's post-purchase findings read, not re-run. Unvalidated with shoppers: NOT VERIFIED.

## Who lands here

A buyer who just paid $1,490 to $5,390. The first need is proof: the order number, that the email went out, and that the money matches what they agreed to.

## Scenarios

1. Card payment that stayed on the page: lands with the full order in the checkout store.
2. Payment that left for the bank (3-D Secure) and came back with `redirect_status=succeeded`: the cart is completed on arrival (`restoreBag` then `place()`).
3. Reload as a signed-in owner: the order is read again (`loadOrder`).
4. Reload as a guest: only a reduced receipt can be restored; or nothing, which shows "No recent order on this device".
5. Bank confirmed but Medusa refused the order: an error sentence plus the way to My orders.

## Assumptions

- A thank-you line with the number is enough celebration; no confetti, no cross-sell (refused patterns in 00-mobbin.md).
- The next step most buyers want is their orders list, so it is the one solid action; going back to the shop is a quiet link.
- Line packshots help a buyer confirm the right material at a glance.

## Open questions

- A delivery estimate on the receipt needs a lead-time field on the order.
- A printable receipt is not offered.
