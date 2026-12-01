## Mobbin pass: showroom

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_sections` (web) and `search_screens` (iOS and web, mode deep), 2026-11-30. Links are exactly as the tools returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass. Filter: luxury, editorial, photography-led; no sale banners, countdowns, free-shipping bars, promo fields above totals or equal-card grids.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| In Common With | Web | https://mobbin.com/sites/sections/9756d241-36d8-4d7c-af6f-38f6a982a2eb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Our Catalog": a tall bathroom photograph with the Orb light in use, a short paragraph, the packshot with "From $300.00" and "Shop" small beside it, hairlines holding the columns | TAKE: prompt ref, re-opened. A room in use with the piece's packshot and price beside it; a direct model for a room in the showroom catalogue and for bento B2. |
| Samara | Web | https://mobbin.com/sites/sections/f53bcfb9-579b-43ad-8923-89e66973e8fe?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | City name large over a rule, address, hours in two columns with "Scheduled tours only", one photograph of the entrance | TAKE: a physical showroom as address, hours, booking rule and one photo, nothing more. Refuse the bright blue pill button. |
| Samara | Web | https://mobbin.com/sites/sections/c6c00a9a-496b-419e-9ba1-5c2ac1b207e3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Not near a showroom? We're available via email. Or give us a call." with one link | TAKE: the fallback for buyers outside the showroom cities, which points to the consultation flow. |
| SOTF | Web | https://mobbin.com/sites/sections/38d3bac8-29aa-4cf3-8051-82d84c27e41e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Our stores": two tall photographs, city in caps and street address under each | TAKE: two locations as two photographs with captions; works for a small number of showrooms. Refuse the red "Sales" item in the side nav. |
| Craft Agency | Web | https://mobbin.com/sites/sections/b9f10246-c8f9-47a1-9b5b-777dd981534e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | City names stacked in display type, the selected one dark and the rest faded, address card under it | TAKE: a typographic city picker that swaps the address. Refuse the pink name tags on the letters. |
| YLLW | Web | https://mobbin.com/sites/sections/d623a09e-1179-49d4-9d94-edb8a2904567?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Brand index as ruled accordion groups A to G, H to O, P to Ö with one open | TAKE: a ruled A to Z index; fits a catalogue of rooms or makers. Refuse the "widest range on the market" headline. This is a different YLLW section from the prompt's. |
| Zendesk | Web | https://mobbin.com/sites/sections/873a386e-82eb-4afd-84cb-4eb078aac39a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Three equal office photos above three equal city tiles, "Free trial" and "Buy now" in the nav, a chat bubble | REJECT: three equal cards per row, the grid ATELIER is moving away from. |

Not re-opened in this pass: YLLW (696f3776), the prompt's left-index concept section. Its prompt verdict is unchecked against the image.

Queries used:
- `furniture brand showroom locations section` (search_sections, limit 8)
- `In Common With catalogue section with room photograph and product price` (search_sections, limit 5)
