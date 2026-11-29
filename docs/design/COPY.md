# Copy deck: storefront group

Source of truth today: one module per screen in `packages/app/storefront/copy/` (`home.ts`, `product.ts`, `bag.ts`), each holding that screen's one object. W5 moves `homeCopy` to the `shop-home` global, `productCopy` to `product-page` and `bagCopy` to `bag`; the field names stay. Product names, prices, dimensions and material names are catalog data (seed now, Medusa and Payload later), not copy.

Voice: plain, specific, unhurried. Sentence case. No urgency, no discounts, no exclamation marks. Say what happens, then stop.

## Home (`homeCopy`)

| Field | Copy | Why |
| --- | --- | --- |
| `materialsHeading` | Start with the material | The screen's one instruction |
| `materialsBody` | Every upholstered piece comes in the cloth you choose. Pick one to see what it covers. | Says what the rail does |
| `materialsShowing` | Pieces in | Grid heading when filtered: "Pieces in sage wool" |
| `materialsClear` | Show every piece | Names the result, not "Reset" |
| `leadHeading` | Six pieces to start with | Honest count of what exists |
| `serviceHeading` | Delivered to the room | |
| `serviceBody` | In New York, Los Angeles, the Bay Area and Chicago, two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout. | Decision 7 and Prompt 3 §9 item 7: four regions, three four-hour slots |
| `heroImageAlt` | A limewashed living room in late-afternoon light, with the Arc Modular Sofa in ivory bouclé and a leather lounge chair | Describes the photo |

## Product page (`productCopy`)

| Field | Copy |
| --- | --- |
| `fromPrefix` | From |
| `materialLabel` / `materialSelected` | Material / Selected |
| `addToBag` / `added` / `viewBag` | Add to bag / Added to your bag / View bag |
| `swatchNote(name)` | <name> sample. The photos show another cloth; your piece is made in the one you choose. |
| `viewInRoom` / `viewInRoomNote` | View in your room / Place it at full size with your phone camera, in the iPhone and Android app. |
| `dimensionsLabel` | Dimensions (value from `formatDimensions`: "W 290 × D 130 × H 70 cm") |
| `deliveryLabel` / `deliveryBody` | Delivery / Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US. |

## Bag (`bagCopy`)

| Field | Copy |
| --- | --- |
| `heading` | Your bag |
| `countOne` / `countMany` | 1 piece / <n> pieces |
| `decrease` / `increase` / `remove` | One fewer / One more / Remove (each labelled with the product name for screen readers) |
| `subtotal` | Subtotal |
| `delivery` / `deliveryValue` | Delivery / Priced at checkout from your ZIP code |
| `tax` / `taxValue` | Tax / Calculated at checkout |
| `checkout` / `checkoutNote` | Continue to checkout / Checkout opens with payments. Your pieces stay here for this visit. |
| `updating` | Updating prices |
| `emptyHeading` / `emptyBody` / `emptyAction` | Your bag is empty / Pieces you add stay here while this tab is open. / Browse the six lead pieces |

## Removed on purpose

"Talk to a designer" and "Book a consultation" were drafted and cut: the consultations route is still `planned` in the navigation registry, and a link to it would be a dead button (law 8). They return when W8 ships consultations.

## Localization notes

- `swatchNote` and `countMany` are functions; translators need the whole sentence with a placeholder, which W5's localized globals provide.
- "ZIP code" is US-only, matching decision 6 (one US market).
