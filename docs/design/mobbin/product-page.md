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

### Re-check 2026-12-02

re-check 2026-12-02: 6 unique Mobbin links probed with an HTTP GET following redirects (each `/screens/<id>` redirects to `/explore/screens/<id>`); all 6 return 200, so no link here has stopped resolving. A made-up screen id returns 404 under the same probe, so 200 means the screen exists. Content was not re-judged.
