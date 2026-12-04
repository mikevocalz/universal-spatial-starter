# My orders: research

Method: scenarios after Erika Hall's "Just Enough Research"; NN/g order-history guidance read, not re-run. Unvalidated with shoppers: NOT VERIFIED.

## Who opens My orders

A buyer with one to five orders, each worth $1,490 to $5,000, placed weeks apart. Made-to-order pieces stay "Being prepared" for weeks, so the list is checked repeatedly.

## Scenarios

1. "Where is my sofa?": scans for the order's status without opening it. Needs status first in each card.
2. "What did I pay?": finds the total on the card, right-aligned with tabular figures.
3. "Which chair did I order?": material and quantity under each piece, with the packshot.
4. Opens the detail for tracking numbers or returns.

## Assumptions

- Status, number and date matter more than an order's photo grid, so the status line leads the card and photos stay small (48×60).
- Newest first (Medusa `order: '-created_at'`).
- A delivered order stays in the list; returns has its own route.

## Data honesty

Four real orders were placed through the store API in the lane's Medusa copy (placed, packed, shipped with a tracking number, delivered) to show the populated states; see `docs/evidence/ui-pass/ui-web-purchase.md`.

## What would change the design

Accounts with more than about ten orders would bring back the status and date filters (Faire) deferred in 00-mobbin.md.
