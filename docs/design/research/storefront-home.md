# Research: storefront home (ATELIER W1)

Method: `design:user-research` skill, jobs-to-be-done framing. This is desk research. No interviews or usability sessions have run yet, so every need below is a hypothesis to test with 5 to 8 shoppers (see Open questions). Tone reference is Design Within Reach; no DWR branding, products or photography are used.

## Jobs to be done

### Shopper (buying for their own home)
- When I open the app with a room in mind, I want to see pieces shot in real rooms, so I can tell whether the store's taste matches mine before I browse.
- When I'm not ready to buy, I want to save pieces and come back, so I don't lose a $3,495 decision in a tab.
- When I'm close to deciding, I want a person to talk to, so I can ask what a photo can't answer (seat depth, fabric wear, lead time).

### Design client (working with an ATELIER designer, or designing their own room)
- When I start a room project, I want an entry point to "design a room" from the home screen, so I don't have to find it inside a product page.
- When I have a saved room, I want to pick up where I left off, so the home screen works as my project's front door.

### Merchant admin (merchandiser editing Payload globals)
- When a collection launches, I want to swap the hero image, headline and link in Payload without a deploy, so the home screen follows the season.
- When stock runs low, I want featured products to drop or show lead time from Medusa automatically, so the home screen never promotes something we can't ship.

## Tasks on this screen
1. Read the hero: one image, one line, one link to a collection or room.
2. Browse by room (living, dining, bedroom, office, outdoor) or by category.
3. Open a featured product (price and lead time visible on the card).
4. Start or resume a room design.
5. Book a chat or video session with a sales rep.
6. Reach search, saved items and bag from persistent navigation.

## What a $3,000-sofa buyer on a phone needs before buying (store discovery)
- Proof of taste in the first screen: room photography, not a product grid or a promo tile.
- A real price on featured cards ("From $3,495"), so they know the price tier before tapping.
- Lead time or "in stock" on featured cards, pulled from Medusa inventory. Made-to-order furniture can take 8 to 14 weeks and a buyer plans around it.
- A human contact path (chat, video appointment) visible without scrolling far.
- Delivery and returns policy one tap away (white-glove delivery, return window, restocking fee).
- Shop-by-room entry, since buyers think "living room," not "seating SKU."

## Data ownership
| Element | Source |
|---|---|
| Hero image, headline, link, room tiles, section titles | Payload global (`home`) |
| Featured product name, price, variant thumbnails, stock/lead time | Medusa (product, variant, inventory) |
| Sales-rep availability (online now / book a time) | Open: Medusa, Payload, or a scheduling service |

## Open questions
1. Does the hero link to a collection, a room, or an editorial story? One choice per release, or a Payload field the merchandiser picks?
2. Do featured cards show "From $X" (lowest variant) or the default variant's price? Medusa returns per-variant prices; the rule must be set.
3. How is lead time stored: per variant in Medusa metadata, or derived from inventory plus a made-to-order flag?
4. Is the sales-rep entry live availability, or a booking form? This decides whether home needs a real-time call.
5. Is "design a room" part of W1, or a placeholder entry pointing to a later wave?
6. Signed-in shoppers: does home show "continue your room" or saved items above the hero?
7. Research plan: 5 phone sessions with people who bought furniture over $2,000 in the last year. Task: "find a sofa for your living room and tell me if you'd trust this store."
