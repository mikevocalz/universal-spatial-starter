# Copy deck: storefront group

Source of truth today: one module per screen in `packages/app/storefront/copy/` (`home.ts`, `product.ts`, `bag.ts`), each holding that screen's one object. W5 moves `homeCopy` to the `shop-home` global, `productCopy` to `product-page` and `bagCopy` to `bag`; the field names stay. Product names, prices, dimensions and material names are catalog data (seed now, Medusa and Payload later), not copy.

Voice: plain, specific, unhurried. Sentence case. No urgency, no discounts, no exclamation marks. Say what happens, then stop.

## Home (`homeCopy`)

| Field | Copy | Why |
| --- | --- | --- |
| `materialsHeading` | Start with the material | The screen's one instruction |
| `materialsBody` | Ten materials, photographed up close. Choose one and the pieces below narrow to the ones made in it. | Says what the rail holds and what choosing does |
| `leadHeading` | Six pieces and the materials they come in | Honest count; names what the tile strip under each card shows |
| `cardMaterialCount(n)` | 5 materials | Beside a card's material strip |
| `upClose(name)` / `upCloseBody(n)` / `upCloseAlt(name)` | Sage wool, up close / 2 pieces are made in it. / Sage wool, photographed close enough to see the weave or grain | The grid's closing tile when fewer than three pieces match |
| `materialsShowing(count, name)` | 2 pieces in sage wool | Grid heading once filtered, with the count |
| `materialsClear` | Show every piece | Names the result, not "Reset" |
| `cardMaterials(names)` | Comes in ivory bouclé, oatmeal linen and sage wool | Accessible name of a card's tile strip |
| `serviceHeading` | Delivered to the room | |
| `serviceBody` | In New York, Los Angeles, the Bay Area and Chicago, two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout. | Decision 7 and Prompt 3 §9 item 7: four regions, three four-hour slots |
| `offline` | You’re offline. The photos already on this page still show, and prices are from when you opened the page. | Offline state |
| `heroImageAlt` | A limewashed living room in late-afternoon light, with the Arc Modular Sofa in ivory bouclé and a leather lounge chair | Describes the photo |
| `b1.heading` | The collections, in their rooms | The modules are collections |
| `b1.headingRoom(name)` / `b1.headingUpClose(name)` | Cognac leather, in a room / Oatmeal linen, up close | B1 heading when its dominant module follows the chosen material |
| `b1.upCloseBody` | No room is photographed in this material yet, so this is the material itself. The pieces above are made to order in it. | Honest fallback when the pack has no room in that material |
| `b1.material.body` | The looped cloth the Arc sofa and the Solace chair are photographed in. | |
| `serviceImageAlt` | A dining room in late-afternoon light, with the Terra Dining Table in travertine, bouclé chairs and a brass pendant | The delivery section's photo |

## Product page (`productCopy`)

| Field | Copy |
| --- | --- |
| `fromPrefix` | From |
| `materialLabel` / `materialSelected` / `materialCount(n)` | Material / Selected / 5 materials |
| `addToBag` / `viewBag` | Add to bag / View bag |
| `added(title, material)` | Arc Modular Sofa in sage wool is in your bag. |
| `swatchShown(material)` | Shown in ivory bouclé. (the chosen cloth is the photographed one, the first in `materialOptions`) |
| `swatchNote(chosen, shown)` | Sage wool sample. The photos show ivory bouclé; yours is made in sage wool. |
| `madeToOrder(material)` | Made to order in sage wool. (no week count until Medusa has lead times) |
| `viewInRoom` / `viewInRoomNote` | View in your room / The ATELIER app for iPhone and Android uses your camera to place it at full size in your room. It asks for camera access first; without it, measure the space against the dimensions above. |
| `roomCaption(material)` | The room photo shows it in ivory bouclé. |
| `cameraDenied` | Camera access is off, so the room view can’t open. Turn it on in Settings, or check the space with the dimensions. (native only) |
| `dimensionsLabel` | Dimensions (value from `formatDimensions`: "W 290 × D 130 × H 70 cm") |
| `deliveryLabel` / `deliveryBody` | Delivery / Two people carry it into the room in New York, Los Angeles, the Bay Area and Chicago. Elsewhere in the contiguous US it comes by parcel or freight. Delivery is priced at checkout from your ZIP code. |
| `offline` | You’re offline. This is the price from when the page opened. You can still add the piece; the bag prices it again when you’re back online. |
| `notFoundHeading` / `notFoundBody` / `notFoundHome` | This piece isn’t in the catalogue / The link may be mistyped, or from a catalogue that has changed. These are the six pieces we make now. / Back to the materials |

## Bag (`bagCopy`)

| Field | Copy |
| --- | --- |
| `heading` / `linkText` | Your bag / Bag (the header link's accessible name is "Your bag, 3 pieces") |
| `countOne` / `countMany` | 1 piece / <n> pieces |
| `materialLabel` / `otherMaterials` | Material / Other materials for this piece (opens the product page on the line's cloth) |
| `decrease` / `increase` / `remove` | One fewer / One more / Remove (each labelled with the product name for screen readers) |
| `subtotal` / `lastConfirmed` | Subtotal / Last confirmed |
| `delivery` / `deliveryValue` | Delivery / Priced at checkout from your ZIP code |
| `tax` / `taxValue` | Tax / Calculated at checkout |
| `checkout` / `checkoutNote` | Continue to checkout / Checkout isn’t open yet. Your pieces stay in this bag until you close the tab. |
| `summaryLink` | Delivery, tax and checkout (compact bar, jumps to the summary) |
| `loading` / `updating` | Pricing your bag / Updating prices |
| `error` / `retry` | The bag couldn’t be priced just now. Your pieces are still here, and the subtotal is the last one confirmed. / Price the bag again |
| `offline` | You’re offline. Your pieces are saved in this tab and the subtotal is the last one confirmed. Prices update when you’re back online. |
| `emptyHeading` / `emptyBody` / `emptyMaterials` | Your bag is empty / Pieces you add stay here while this tab is open. Choose a material to see the pieces made in it. / Choose a material (names the ten tiles under it) |
| `each` | each ("$3,495 each" when a line holds more than one) |

## Brand (`brandCopy`, `storefront/copy/brand.ts`)

| Field | Copy |
| --- | --- |
| `wordmark` | ATELIER (the header link on every screen; W5 moves it to site settings with the logo) |

## Changed in round 2 of the jury gate

| Was | Now | Why |
| --- | --- | --- |
| …without it, the dimensions are the check. | …without it, measure the space against the dimensions above. | "The dimensions are the check" was shorthand; the new line says what to do |
| The shop starts with the ten materials; choose one and see what is made in it. | Choose a material to see the pieces made in it. | Read as site architecture; the ten tiles are now under it |
| One of five cloths for the Arc sofa and four for the Solace chair. | The looped cloth the Arc sofa and the Solace chair are photographed in. | Stilted counting |
| …the prices are the ones from when it opened. | …prices are from when you opened the page. | Plainer |
| The materials, in their rooms | The collections, in their rooms | The modules are named by collection |
| ATELIER (JSX text in the header) | `brandCopy.wordmark` | The only hardcoded JSX string `tooling/check-storefront-copy.mjs` found |

## Changed in the W1 jury-gate pass

Re-read through `design:ux-copy` and `no-ai-slop`. The critic scored content 6; these were the strings that cost it.

| Was | Now | Why |
| --- | --- | --- |
| Every upholstered piece comes in the cloth you choose. Pick one to see what it covers. | Ten materials, photographed up close. Choose one and the pieces below narrow to the ones made in it. | The rail includes oak, walnut and stone, not only cloth; "what it covers" was a pun |
| Six pieces to start with | Six pieces and the materials they come in | Read as an apology; now names what the card shows |
| Pieces in sage wool | 2 pieces in sage wool | The count is the result of the choice |
| From the collections | The materials, in their rooms | Generic section label |
| <name> sample. The photos show another cloth; your piece is made in the one you choose. | Shown in ivory bouclé. / Sage wool sample. The photos show ivory bouclé; yours is made in sage wool. | "Another cloth" was vague, and wrong when the chosen cloth is the photographed one |
| Added to your bag | Arc Modular Sofa in sage wool is in your bag. | Names the piece and the cloth (copy.md §4) |
| Made to order. Two-person delivery to the room in … | Made to order in sage wool. (buy box) and a delivery line that says who carries it and where | Made to order belongs to the chosen material, beside the action |
| Place it at full size with your phone camera, in the iPhone and Android app. | The ATELIER app for iPhone and Android uses your camera … without it, the dimensions are the check. | Says how to get it on web and what happens without camera access |
| Checkout opens with payments. Your pieces stay here for this visit. | Checkout isn’t open yet. Your pieces stay in this bag until you close the tab. | "Opens with payments" read as an internal note; "this visit" was vague |
| Browse the six lead pieces | Start with the material | "Lead pieces" is catalogue jargon; one verb across home and bag |
| bag(0) | Bag (0), named "Your bag, 0 pieces" | Accessibility issue 2 |
| (unused) heroHeading, heroBody, heroAction, leadAction, fromPrefix, backToShop | removed | Dead strings with no screen |

## Removed on purpose

"Talk to a designer" and "Book a consultation" were drafted and cut: the consultations route is still `planned` in the navigation registry, and a link to it would be a dead button (law 8). They return when W8 ships consultations.

## Localization notes

- `swatchNote`, `swatchShown`, `added`, `madeToOrder`, `materialCount`, `materialsShowing`, `cardMaterials` and `countMany` are functions; `cardMaterials` joins names with English "and", and `materialsShowing` and `added` lowercase the material name, which other languages may not want; translators need the whole sentence with a placeholder, which W5's localized globals provide.
- "ZIP code" is US-only, matching decision 6 (one US market).
