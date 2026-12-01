## Mobbin pass: collection

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_sections` (web) and `search_screens` (iOS and web, mode deep), 2026-11-30. Links are exactly as the tools returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass. Filter: luxury, editorial, photography-led; no sale banners, countdowns, free-shipping bars, promo fields above totals or equal-card grids.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Palmer Dinnerware | Web | https://mobbin.com/sites/sections/45ebe93c-de2b-4875-a9e4-8fc67d6269e5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Dinnerware collections" so large it crops at the top edge, a grid view toggle, packshots on one ground with name and product count under each | TAKE: prompt ref, re-opened. Cropped display type and a piece count per collection. Refuse the equal three-across grid as the only layout. |
| Waka Waka | Web | https://mobbin.com/sites/sections/44dd154c-2490-4622-9940-fcbccf9d2cd4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Category filters as one run of comma-separated text; chairs labelled N°0001, N°0002, N°0003 in tiles of different heights | TAKE: object numbers and unequal tile heights break the grid without decoration; filters read as a sentence. |
| Waka Waka | Web | https://mobbin.com/sites/sections/fe089d5d-5adb-4849-a282-ae46d8fd7eac?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Index view: ruled rows of number, name, material ("Birch Wood") and dimensions | TAKE: the list mode for the grid and list toggle, with material in its own column. |
| Huey Lightshop | Web | https://mobbin.com/sites/sections/de8a894a-4d18-4db9-8215-badc027d2696?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Shop the collection": seven pieces numbered 01 to 07, name and price small under each, in a 4 then 3 arrangement | TAKE: numbered pieces with price set small under the packshot. Refuse the ornamental double frames. |
| Crate & Barrel | iOS | https://mobbin.com/screens/458b4637-7bf9-4f8a-9509-a9695490b035?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sofa collection: room photo, a strip of five cloth photographs under it with "+ more", collection name large, "Starting at" | TAKE: cloth photographs attached to the collection photo, the material-first move ATELIER needs. Refuse the "Bestseller" tag on the photo. |
| IKEA | iOS | https://mobbin.com/screens/e8eb3328-8789-4693-a28d-4502ab1ce634?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | STOCKHOLM 2025: a four-line headline and a paragraph on the collection's history before a rail of products | TAKE: the collection opens with its story before any product. Refuse the red "New" labels and superscript cents. |
| Crate & Barrel | iOS | https://mobbin.com/screens/5498b177-beaf-4390-ae9f-d93fb3d591bb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Two-across sofa grid with "In Stock" and "Ships W..." filter chips, "Bestseller" over each name, certification icons, three tiny swatches | REJECT: equal cards with badges and stock filters; the swatches are too small to read as cloth. |
| Klarna | Web | https://mobbin.com/sites/sections/c39270b0-f69d-4ab5-9991-b3669ee6ded0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Four-across product grid with red percent-off badges, struck prices, star ratings, a "Sale" filter group at the top | REJECT: a deal grid; every pattern the brief refuses in one view. |
| bella | Web | https://mobbin.com/sites/sections/a0e31a16-71e3-441f-a2c2-5c2cf593cbc2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Three-across grid of white cards with "Bestseller" labels, colour dots and feature chips | REJECT: equal cards with labels and chips, the generic catalogue grid. |
| Cosmos | Web | https://mobbin.com/sites/sections/57934ff2-ce19-430d-911f-d6c7fb1c8ae0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Masonry of mixed products on black with a price chip on each image | REJECT: price chips over the photographs and a dark ground. The mixed heights are worth noting. |

Not re-opened in this pass: In Common With, Strata (2e9d36fe). The query naming it returned the In Common With home hero instead. Its prompt verdict is unchecked against the image.

Queries used:
- `furniture store collection page with product grid` (search_sections, limit 8)
- `In Common With collection hero with room photograph` (search_sections, limit 6)
- `In Common With catalogue section with room photograph and product price` (search_sections, limit 5; returned the Waka Waka index)
- `furniture store app sofa category product listing` (search_screens, ios, limit 6)
