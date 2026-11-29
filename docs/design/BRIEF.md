# ATELIER storefront brief

Group: storefront home, product page, bag. Method: `atelier-designer-pro` (tailored from Web Designer Pro, installed at `~/.claude/skills/atelier-designer-pro`, not in this repo). Self-authored under the owner's standing rule "decide, don't ask"; inputs were the master prompt §1, §1a and W1, the decisions in `docs/evidence/PR0/DECISIONS.md`, and the desk research in `docs/design/research/`.

## Store discovery

Who buys a $3,000 sofa on a phone: someone who has already decided the room needs a sofa and is now deciding which one, often after seeing it in a room photo. They are buying for years, they will live with the cloth every day, and the piece has to fit through a doorway and into a corner. Research notes per screen are in `docs/design/research/{storefront-home,product-page,bag}.md`; the Mobbin references are in `docs/design/mobbin/`.

What they need to see before they buy:

1. The piece in a room, in daylight, at a believable scale.
2. The cloth up close, named, with every option shown as a photograph of the material, not a colour dot.
3. The exact price for what they chose, with no strikethrough, badge or countdown.
4. Width, depth and height in centimetres, and a way to check it in their own room (AR on the phone app).
5. How it arrives: made to order, two people carry it in (in the four white-glove regions), or parcel and freight elsewhere.
6. Returns and lead time for the chosen material. Neither exists in the data yet (Medusa owns both; see "Open" below).

## The one feeling

**Choosing the cloth feels like being handed the sample book.** Every screen keeps the material in view: chosen first on home, carried as a chip onto the product photo, and still on the bag line.

## Who the store is not for

Deal hunters. No sale banners, no "only 2 left", no free-shipping progress bar, no promo-code field above the total. Mobbin references with those patterns are logged as REJECT with the reason.

## Category default refused

The top furniture stores share a full-bleed room hero, a "Shop now" pill, a three-up category tile row and a sale strip. The generated-design default for this brief is worse: warm cream ground, a high-contrast serif headline and a terracotta accent. Direction Plinth was built close to that default on purpose, to measure it; it lost (DIRECTIONS.md).

## Open

| Item | Owner | Effect today |
| --- | --- | --- |
| Lead time per variant | Medusa (M-workstream) | The product page says "Made to order" with no week count |
| Returns policy text | Payload global `product-page` (W5) | Not shown; no invented policy |
| Delivery fee and tax | Medusa shipping options and Stripe Tax provider | The bag says both are priced at checkout from the ZIP code |
| Per-material photography | Asset pack v2 | The chip shows the chosen cloth beside one photographed finish, with a line saying so |
