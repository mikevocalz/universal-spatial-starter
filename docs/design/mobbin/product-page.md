## Mobbin pass: product-page

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, platform `ios`, 2026-11-28. URLs are exactly as the tool returned them. Judged from the low-res previews.

Filter: luxury, editorial, photography-led. No discount-retail patterns.

### Adopted
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Crate & Barrel | iOS | https://mobbin.com/screens/90ba0df2-eb6c-443e-8525-0ba300af91e2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sofa collection card: large photo, strip of fabric swatches with "+ more", collection name, "Starting at $1,899" | TAKE: swatch strip directly under the photo shows fabric range before the tap; "+ more" handles long fabric lists. Drop the "Bestseller" sticker. |
| Crate & Barrel | iOS | https://mobbin.com/screens/f0e80509-2f82-46e5-80d1-028a89f954a6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sofa PDP: studio photo, "View In My Room" pill on the image, thumbnail row, quantity stepper, Add to Cart, Add to Registry | TAKE: AR entry sits on the image where the eye already is. Refuse the "Up to 15% off" promo ticker and the quantity stepper (nobody buys three sofas). |
| Apple Store | iOS | https://mobbin.com/screens/e3e050cb-11eb-40c4-8359-bcb945bae9e7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-screen 3D viewer with AR / Object toggle, close and share, selected color label at the bottom | TAKE: the AR view keeps the chosen variant named on screen, so the shopper knows which fabric they're placing. |
| Doji | iOS | https://mobbin.com/screens/9b09614d-8d70-44df-8f61-3eb03144225a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Product on white, brand, name, $3,290 price, Buy and Try On as two equal buttons, "More to Explore" | TAKE: a $3,000+ price shown plainly under the name with no badges; paired primary actions map to Add to bag / View in your room. |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Faire Wholesale | iOS | https://mobbin.com/screens/2b45c43d-d029-417f-b7d6-c0bff78c2e52?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Price with MSRP comparison, "Top 5% reordered" badge, 12 color circles plus "11 more", shipping bullets, returns callout | REJECT: MSRP comparison and ranking badge are wholesale/discount cues. The labelled "Color: Red & Green Mix" above swatches is worth keeping. |
| ZARA | iOS | https://mobbin.com/screens/61a24089-f329-4527-befe-e281c5ac5423?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Editorial photo, "Few items left", struck-through price with "-40%", Add button, color thumbnails | REJECT: scarcity copy and markdown pricing undercut a full-price $3,495 piece. |

Also returned and not logged: Best Buy and Walmart AR entry screens (promo-heavy chrome), ASOS virtual try-on (apparel-specific), Alta, Zalando 3D bag viewer, Amazon luxury listing with "10% off" banner.

### Patterns refused
- Strikethrough, MSRP or percent-off pricing (Faire, ZARA).
- Scarcity and ranking badges: "Few items left", "Bestseller", "Top 5%".
- Promo ticker above the gallery (Crate & Barrel PDP).
- Quantity stepper as a primary control on large furniture.

### Queries used
- `furniture product detail with fabric variant swatches` (ios, limit 6). Returned 2 results, so two variants were added:
- `product detail page with view in your room AR button` (ios, limit 5).
- `luxury fashion app product detail page` (ios, limit 5).

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_sections` (web) and `search_screens` (iOS, mode deep), 2026-11-30. Links are exactly as the tools returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| In Common With | Web | https://mobbin.com/sites/sections/ed0fc4a0-b230-47cd-9e75-2c53223b481c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Left half: title, Finish, Hardware and Wiring as ruled select rows, "Lead Time: 12 Weeks" and "Est. Ship Date" above one ruled row holding quantity, "From $1,750.00" and Add to Cart. Right half: the piece in a room | TAKE: prompt ref, re-opened. Lead time and ship date sit above the price, which answers the open lead-time line in BRIEF.md. Refuse the very small type at phone width. |
| Waka Waka | Web | https://mobbin.com/sites/sections/1e3eb0ac-d897-4da4-8009-669f0ad339e9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-width walnut-coloured field; "Compartment Chair (17.5x18x32x17)" at display size, dimensions in a lighter weight | TAKE: prompt ref, re-opened. Dimensions set beside the name at the same size. Refuse the hidden controls (only "Pause" and "Info" visible). |
| Waka Waka | Web | https://mobbin.com/sites/sections/ff43a6aa-be59-4fc6-a10e-fef4c3cc7bfd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Info panel: thumbnails top left, name and dimensions over a rule, a paragraph listing every cloth by name | TAKE: the cloth list is written as prose under a rule, which suits a short material note under the swatch rows. |
| Huey Lightshop | Web | https://mobbin.com/sites/sections/e5b646a5-adaa-4445-b06f-fc1f3064be4d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large photo left with thumbnails; right: title, price, colour and size radios, a "Details & downloads" table (dimensions, materials, bulb, downloads) | TAKE: dimensions and materials in a two-column ruled table with a tear sheet download, a trade-friendly detail. Refuse the slate add-to-cart bar, which reads disabled. |
| BAGGU | Web | https://mobbin.com/sites/sections/710c23c3-efd9-4a9b-a1f3-cbdc9543c6a1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Photos tile edge to edge on the left; name, price, colour swatches and Add to Cart on the right; Details, Materials, Shipping tabs | TAKE: prompt ref, re-opened. Photographs scroll while the buy column stays put. Refuse the free-shipping strip, the Shop Pay instalment line and the bulleted spec list. |
| The New Yorker | Web | https://mobbin.com/sites/sections/72870a59-828d-4e6a-b3e8-fd6b7c834038?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Packshot left; "Limited Edition" tag, serif title, price, quantity, Add to Cart, "Ships on: July 16, 2025" directly under the button | TAKE: prompt ref, re-opened. A dated ship line under the action. Refuse the sale code strip across the top. |
| Ghost | Web | https://mobbin.com/sites/sections/d2a5c3c6-d10f-4d64-bb8e-a306ac311f78?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Specs" with Material open: object image, then small caps labels (Enclosure, Finish) against values; Dimensions and Design as ruled rows below | TAKE: label and value rows under one open section suit frame, cloth, fill and dimensions. |
| United Carriers | Web | https://mobbin.com/sites/sections/e92716c6-4a07-4448-9d39-71cf450a961f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Packshot on grey, ruled Details, Size, Shipping and Returns rows, a bottom bar with name, colour, quantity, price, Add to Cart and Buy Now | REJECT: the bottom bar carries two buttons and a quantity stepper for one chair; STORE-CONTRACT.md allows one filled button. The ruled returns row is worth keeping. |
| Glossier | Web | https://mobbin.com/sites/sections/a285bae6-a618-4c98-a95a-d27272eec13b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Title with star rating and "NEW" tag, add to bag with price, Afterpay line, an "Add on" list of three other products under the button | REJECT: ratings, a badge, instalment pricing and a cross-sell list all sit between the buyer and the one decision. |
| Crate & Barrel | iOS | https://mobbin.com/screens/687e138c-95c6-4fce-a0e1-3fab98679d91?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "More options": sofa packshot, fabric name, feature checkboxes (Family Friendly, Velvet, Easy Care), flat colour dots | REJECT: cloth chosen by checkbox filters and flat dots; the brief requires every option shown as a photograph of the material. |
| SKIMS | iOS | https://mobbin.com/screens/17b0e9ce-ff45-4301-b81d-7a4530dc84f6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Name, price, Classic and Limited colour dots with a red "Sale" marker, size chips, "Everyone agrees" copy | REJECT: a sale marker inside the swatch set and borrowed-consensus copy. |

Not re-opened in this pass: VanMoof (b47441b4), Runway Physical Matter (b222405c), Apple HomePod mini, Revolut Business, Crate & Barrel iOS (f0e80509), IKEA and Target AR. Their prompt verdicts are unchecked against the image.

Queries used:
- `In Common With furniture product page` (search_sections, limit 4)
- `furniture store product detail section with material options and lead time` (search_sections, limit 8)
- `BAGGU product page with sticky add to cart` (search_sections, limit 4)
- `furniture app product detail screen with material selection` (search_screens, ios, limit 6)
