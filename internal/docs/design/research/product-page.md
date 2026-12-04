# Research: product page (ATELIER W1)

Method: `design:user-research` skill, jobs-to-be-done framing. Desk research only; no sessions have run. Every need below is a hypothesis for the usability round in Open questions.

## Jobs to be done

### Shopper
- When I find a sofa I like, I want to see it in the fabric and leg finish I'd actually order, so I'm judging the real piece and not the default photo.
- When I'm unsure about size, I want exact dimensions and a way to place it in my room in AR, so I know it fits through the door and in the space.
- When I'm unsure about fabric, I want to order swatches, so I can see and touch the color before spending $3,495.
- When the price is high, I want to know what I'm paying for (frame, fill, maker, warranty), so the price reads as earned.

### Design client
- When I'm designing a room, I want to add this configured piece to a room board, so I can compare it with other pieces in context.
- When I need advice, I want to share this exact configuration with a sales rep or designer by chat or video, so we're looking at the same thing.

### Merchant admin
- When I add a product, I want variants (fabric, finish, size) and their prices to come from Medusa, and story copy, care notes and materials to come from Payload, so neither system duplicates the other.
- When a fabric is discontinued, I want its swatch to disappear from the selector without editing page copy.

## Tasks on this screen
1. View the gallery: room photo first, then studio angles, detail shots, dimension drawing.
2. Pick fabric or leather from swatches grouped by material; pick finish; pick size if offered.
3. See price update with each selection (Medusa variant price).
4. See stock or lead time for the chosen variant.
5. Open "View in your room" (AR) with the chosen configuration.
6. Order free swatches.
7. Add to bag; or save; or add to a room design.
8. Start chat or book a video consult about this piece.
9. Read dimensions, materials, care, warranty, delivery and returns.

## What a $3,000-sofa buyer on a phone needs before buying
- The price for the exact configuration, updating live, with no strikethrough or "was" price.
- Lead time for the selected variant ("Ships in 10 to 12 weeks" or "In stock, delivers in 2 weeks").
- Dimensions in inches and cm, including seat height, seat depth and door clearance; AR as the confirmation, not the only source.
- Fabric shown large enough to read texture, with the fabric name and material (e.g. performance bouclé, 100% wool).
- Delivery terms: white-glove fee, room-of-choice placement, packaging removal, return window and who pays return freight.
- A visible way to ask a person before committing.

## Data ownership
| Element | Source |
|---|---|
| Title, variants, options, price per variant, inventory | Medusa |
| Gallery images | Open: Medusa product images vs Payload media |
| Story copy, materials, care, maker, warranty, delivery/returns text | Payload (product content collection or global) |
| AR model (USDZ/GLB) per variant | Open |

## Open questions
1. Does each fabric need its own photography and AR texture, or does the gallery show a default fabric with a swatch preview only?
2. How many fabrics per sofa? Above about 12, the selector needs grouping (by material or color family) or a full-screen picker.
3. Are swatch orders a Medusa product (free, $0 line item) or a separate request form?
4. Does the AR model change with fabric selection in W1, or show one finish?
5. Where does "Add to room design" go if room design ships after W1?
6. Is warranty and delivery copy one Payload global for all products or per product?
7. Test plan: give 5 participants a target configuration (e.g. 84" sofa, oat bouclé, walnut legs) and time how long it takes to reach the right price and lead time.
