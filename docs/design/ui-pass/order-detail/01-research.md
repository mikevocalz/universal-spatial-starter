# Order details: research

Method: scenarios after Erika Hall's "Just Enough Research"; NN/g guidance on order status pages read. Unvalidated with shoppers: NOT VERIFIED.

## Scenarios

1. A buyer arrives from an email or My orders to answer "when does it arrive and how do I follow it?". Needs: status at the top, then the tracker, then the tracking link.
2. A buyer checking the charge against a card statement: total and order number in the first card, selectable.
3. A buyer sharing the link with a partner: the route is a real URL; a foreign or unknown id resolves to "Order not available" without saying whether it exists (product-decisions trust wall).
4. A buyer after requesting a return: the returns and exchanges rows appear in the delivery card.

## Assumptions

- Four facts carry the page: status, placed date, total, number.
- The current tracker stop explains itself in one sentence; earlier stops show their dates.
- Line amounts are shown here (they are not on the list cards) because this is where the charge is checked.

## Open questions

- Delivery address and payment method are not in `ORDER_FIELDS`; adding them is a commerce client change for a later wave.

## What would change the design

Once the address and payment method are in the order fields, they join the strip as a second row (Selfridges four-column grid).

## Evidence

Orders 2 to 5 in the lane's Medusa copy, read at `/orders/<id>`, give one detail page per fulfilment state.
