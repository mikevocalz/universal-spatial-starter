# Product: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Payload product content** (through Medusa): title, collection, design note, dimensions, care, gallery photos and their alt text, option and material names, page sections below the buy box.
- **Medusa**: prices, stock, refusal messages from the bag.
- **Copy deck** `packages/app/storefront/copy/product.ts` (`productCopy`), `packages/app/content/copy.ts` (`contentCopy`), `packages/app/storefront/copy/wishlist.ts` (`wishlistCopy`). W5 moves `productCopy` into the `product-page` Payload global.
- **Kit literals**: Lightbox "Close image", "Previous image", "Next image".

## Strings on screen

| Element | Key | Text |
|---|---|---|
| Back | `productCopy.backToShop` | Back to the shop |
| Gallery region | `galleryLabel` | Product photography |
| Lead photo button | `galleryEnlarge(n)` (new) | Open product photo 1 full screen |
| Thumbnail | `galleryPhoto(n)` | Show product photo 2 |
| Swatch note | `swatchNote(material)` | Ivory bouclé sample. Selecting a finish changes your order, not the photography. |
| No photographs | `galleryUnavailable` | Photography is not available for this piece yet. |
| Buy box region | `purchaseLabel` | Choose a finish and add to bag |
| Price prefix / no price | `fromPrefix` / `priceMissing` | From / Not priced for your region |
| Stock | `madeToOrder` / `inStock(n)` / `soldOut` / `unavailable` | Made to order / Last one in stock, In stock / Sold out in this material / Not available in this material |
| Action | `addToBag` / `adding` | Add to bag / Adding to your bag |
| Result | `added` / `viewBag` / `addFailed` | Added to your bag / View bag / It was not added. Try again. |
| Facts | `contentCopy.dimensionsLabel` / `careLabel`, `productCopy.deliveryLabel` / `deliveryBody` | Dimensions / Care / Delivery / Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US. |
| Model | `contentCopy.modelHeading` / `configure` / `modelLabel(title)` | In three dimensions / Choose materials in 3D / 3D model of the Arc Modular Sofa, turning slowly |
| Save | `wishlistCopy.save` / `unsave` / `signInToSave` | Save to wishlist / Remove from wishlist / Sign in to save pieces |
| Missing / failed | `contentCopy.productMissingHeading` / `productMissingBody` / `backToShop`; `loadFailedHeading` / `loadFailedBody` / `retry` | This piece is not in the shop / It may have been renamed or retired. The shop lists every piece on sale. / Back to the shop; The shop did not load / Check your connection and try again. Your bag is kept on this device. / Try again |

## Changed in W3

One key added: `productCopy.galleryEnlarge`. No existing string changed.

## Voice check

Passes: sentence case, no exclamation marks, no banned words, stock lines state facts without urgency. "Ivory bouclé" in the swatch note example is catalog data.

Findings:
- `addFailed` "It was not added. Try again." does not say what "it" is when read out of context; "The piece was not added. Try again." is clearer.
- `galleryEnlarge` and `galleryPhoto` both start with a verb and the photo number; consistent.
