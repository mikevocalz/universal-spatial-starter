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

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_sections` (web) and `search_screens` (iOS, mode deep), 2026-11-30. Links are exactly as the tools returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Huey Lightshop | Web | https://mobbin.com/sites/sections/0548a89a-dd97-4cc7-8b09-76c9d414b1c6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Kitchen photographed edge to edge under a thin text nav; a three-line pitch set small, low left, on the photo | TAKE: prompt ref, re-opened. The pitch sits on the photograph at reading size and the warm room does the colour work. Refuse the script accent in "Shop the collection". |
| In Common With | Web | https://mobbin.com/sites/sections/a87f2a50-8a78-4193-b491-5589059041fa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Interior with daylight; wordmark at mid size inside the photo, one line and "Explore the Core Collection" at the lower left | TAKE: the wordmark lives inside the room instead of in a header bar. Refuse the pale nav text, which loses contrast on the limewash wall. |
| IKEA | Web | https://mobbin.com/sites/sections/759d9ce9-16c7-471a-b0cc-c1d5286a679b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Hero split into a large room tile, one flat-colour "Go shopping" tile and one packshot tile | TAKE: prompt ref, re-opened. The first screen is already a bento with three tile sizes. Refuse the yellow and the rounded corners. |
| bella | Web | https://mobbin.com/sites/sections/1a1af3a8-4165-4918-a511-71e3745b0886?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Two tiles: wordmark at poster scale over a sky photo, a narrow product tile beside it | TAKE: prompt ref, re-opened. A wordmark at poster scale paired with one product. Refuse the "Best-seller" pill and the saturated red. |
| bella | Web | https://mobbin.com/sites/sections/276ed59a-6957-45a8-8421-c85687aaa8c0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Before and after slider: one appliance across two scenes split by a drag handle | TAKE: prompt ref, re-opened. Candidate for one sofa in two cloths. Refuse the headline across the image centre. |
| ZARA (Zara Home) | iOS | https://mobbin.com/screens/86ee9ac3-1731-4583-9168-018655aabe7b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Brand names as a typographic tab row, one kitchen photo, then a row of tall editorial tiles with small caps captions | TAKE: tall tiles with caption under show four rooms without a card grid. |
| Crate & Barrel | iOS | https://mobbin.com/screens/a0fc06f2-9241-45ba-8097-d888e05c4554?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A travertine table and boucle sectional filling the screen under a transparent header | TAKE: the first screen is one room in ATELIER's own materials with nothing laid over it. |
| IKEA | iOS | https://mobbin.com/screens/7349d5bf-ce94-4c47-a4aa-3b4b40cfebbc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "See all offers" bar pinned at the top, a bell, tag icons on every room photo | REJECT: offers first and price tags on the photos turn the room into a deal list. |
| Duolingo | Web | https://mobbin.com/sites/sections/137b8069-5f02-457e-80ca-3296bbf7a8f6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Green "Spend $50, get a free pin" strip above a rounded hero photo | REJECT: a threshold promo strip above the hero, the pattern the brief rules out. |
| Vizcom | Web | https://mobbin.com/sites/sections/c97fa837-3f6c-40d3-84aa-0db5484f710f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Dark ground, display headline, five chairs in equal white boxes in a row | REJECT: dark ground plus an equal packshot row reads as the templated build the prompt names. |

Not re-opened in this pass: Aino Agency, Savor, Instacart (NYT Cooking), KOBU, Nite Riot and Apple HomePod mini. None came back in the queries below; their verdicts stand as written in the prompt and are unchecked against the image.

Queries used:
- `furniture and lighting store hero section with room photograph` (search_sections, limit 8)
- `home decor store app home screen with editorial room photography` (search_screens, ios, limit 6)
