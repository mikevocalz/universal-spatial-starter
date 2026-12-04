## Mobbin pass: storefront-home

Skill: `mobbin-pass` (its procedure is written for Moyo; structure adapted for ATELIER: adopted vs refused, structural moves only, no copying of style, palette, type or copy). Source: Mobbin MCP `search_screens`, platform `ios`, 2026-11-28. URLs are exactly as the tool returned them. Judged from the low-res previews the tool returned.

Filter: luxury, editorial, photography-led. No discount-retail patterns.

### Adopted
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Crate & Barrel | iOS | https://mobbin.com/screens/0e086452-b2a3-4886-b281-45ddaa1814e3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-bleed room photo of a sectional, one headline, one "Shop Sofas & Sectionals" button, five-tab bar | TAKE: one room image plus one action is the right first screen for a $3,000 sofa buyer. |
| ZARA (Zara Home) | iOS | https://mobbin.com/screens/7679f8e9-e4ae-4743-ac71-f2c6f5af96fa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-screen bedroom photo with wordmark, minimal text nav (Menu, Account, bag count) | TAKE: photography carries the whole screen; text-only nav keeps chrome out of the image. |
| HBX | iOS | https://mobbin.com/screens/7b7b6aac-5d70-42dc-a224-b64a3a87f8c6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Named editorial rails ("The Investment Edit", "New In: Archives"), product cards with brand, name and price | TAKE: titled horizontal rails with visible prices map to Payload-titled sections fed by Medusa products. Skip its "Sale" tab. |
| SSENSE | iOS | https://mobbin.com/screens/e757c5e0-267b-4955-978f-e093c90b88f9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large type-only list of designers under "New from", then recommendation rails | TAKE (structure only): a typographic index works for "shop by room" or "shop by designer". Refuse the "25% off with code" banner above it. |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| IKEA | iOS | https://mobbin.com/screens/a759f9a6-422b-42f9-a998-022fbd5fac03?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Search bar, Products/Rooms tabs, "Offers and deals" as the first tile, grey category grid with cutout products | REJECT: deals first and cutout-on-grey tiles read as catalog retail. The Products/Rooms toggle is worth testing later. |
| Best Buy | iOS | https://mobbin.com/screens/bb1375c7-0898-4cf5-91cd-06190c05f173?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saturated header, notification badge, room chips, round product cutouts, sponsor promo block | REJECT: badge counts, chip rows and promo blocks fight the photography. |

Also returned and not logged: Etsy (category grid), Squarespace (site-builder editor chrome), eBay (marketplace card feed). None fit a single-brand luxury store.

### Patterns refused
- Deals or offers tile as the first content block (IKEA, SSENSE banner).
- Notification badges on the home header (Best Buy).
- Grey cutout product tiles in place of room photography (IKEA).

### Queries used
- `furniture store app home screen` (ios, limit 6). The brief's "furniture storefront home" phrased as Mobbin's tool asks: screen type plus app type.
- `luxury ecommerce app home screen` (ios, limit 4), added for luxury references.

### Re-check 2026-12-02

re-check 2026-12-02: 6 unique Mobbin links probed with an HTTP GET following redirects (each `/screens/<id>` redirects to `/explore/screens/<id>`); all 6 return 200, so no link here has stopped resolving. A made-up screen id returns 404 under the same probe, so 200 means the screen exists. Content was not re-judged.
