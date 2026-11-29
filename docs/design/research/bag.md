# Research: bag (ATELIER W1)

Method: `design:user-research` skill, jobs-to-be-done framing. Desk research only; no sessions have run. Treat each need as a hypothesis.

## Jobs to be done

### Shopper
- When I review my bag, I want to see each piece exactly as configured (fabric, finish, size), so I don't order the wrong one.
- When the order is large, I want delivery dates per item, so I know whether the sofa and the side table arrive together or weeks apart.
- When I see the total, I want delivery fees and tax spelled out before checkout, so the number doesn't jump on the payment screen.
- When I'm not ready, I want to move an item to saved without losing its configuration.

### Design client
- When my bag comes from a room design, I want to see which room each piece belongs to, so I can buy one room at a time.
- When a designer or sales rep built my bag, I want to see that and ask them about it from here.

### Merchant admin
- When a variant goes out of stock or its lead time changes, I want the bag to show it before checkout (from Medusa), so we don't take orders we can't fill on the promised date.
- When delivery or returns terms change, I want to edit the bag's policy copy in a Payload global.

## Tasks on this screen
1. Review line items: photo of the chosen configuration, name, options, price, quantity.
2. Change quantity, edit configuration (back to product page with options kept), move to saved, remove.
3. Read per-item availability: in stock, made to order with lead time, or no longer available.
4. Read order summary: subtotal, delivery (white-glove fee or quote), estimated tax, total.
5. Enter ZIP or postal code to get delivery estimate and fee.
6. Proceed to checkout; or contact a sales rep about the order.

## What a $3,000-sofa buyer on a phone needs before buying
- The configuration repeated in words under each photo ("84 in. / Oat bouclé / Walnut legs"), so they can catch a mistake.
- Per-item ship window, and whether items ship together or separately.
- Delivery cost and service level stated plainly (threshold delivery vs room-of-choice with assembly).
- Return terms for made-to-order items, which are often final sale; this must appear before checkout, not in fine print after.
- One clear checkout button, with financing or Apple Pay as secondary options if offered.
- A way to ask a person ("Questions about your order? Chat or book a call").

## Data ownership
| Element | Source |
|---|---|
| Line items, variant options, unit price, quantity, totals, tax estimate | Medusa cart |
| Inventory and lead time per variant | Medusa |
| Delivery tiers and fees | Open: Medusa shipping options vs Payload copy plus Medusa price |
| Policy text (returns, made-to-order terms, delivery explainer), empty-bag copy | Payload global (`bag`) |

## Open questions
1. Is white-glove delivery a Medusa shipping option with a fixed price, or quoted by ZIP? This changes whether the bag can show a total before an address.
2. Are made-to-order variants returnable? If not, does the bag need explicit acknowledgement or just clear copy?
3. Does the bag group lines by shipment (in stock vs made to order) or list them flat?
4. Do promo codes exist at all? If not, the bag has no code field.
5. Is "saved for later" a Medusa wishlist or app-side storage tied to the account?
6. If room design ships in W1, should bag lines show the room they came from?
7. Test plan: 5 participants with a prepared bag (sofa made to order plus an in-stock lamp). Ask: "When does each arrive and what will you pay in total?" Count correct answers.
