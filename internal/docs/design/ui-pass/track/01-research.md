# Track delivery: research

Method: scenarios after Erika Hall's "Just Enough Research"; NN/g delivery-status guidance read. Unvalidated with shoppers: NOT VERIFIED.

## Scenarios

1. A made-to-order sofa, weeks from shipping: the buyer needs to see it is in the workshop ("Being prepared"), not lost.
2. Packed and waiting: needs to know the carrier has not collected it yet.
3. On its way: needs the tracking number as a link to the carrier.
4. Several open orders: each has its own card and tracker.

## Assumptions

- Four stops are enough to answer "where is it": placed, packed, on its way, delivered. Medusa fulfilment timestamps give the dates.
- A stop with no date yet shows no date; future stops are visibly upcoming (hairline rail, small hollow dot).
- Delivered orders leave this page and stay in My orders.

## Evidence

Order 2 (placed), 3 (packed) and 4 (shipped with UPS tracking) in the lane's Medusa copy cover the three open states; order 5 (delivered) appears only under returns and My orders.

## What would change the design

A carrier feed with intermediate scans (out for delivery, delayed) would add stops or a status sentence under the current one; Medusa fulfilments carry only created, shipped and delivered times today.
