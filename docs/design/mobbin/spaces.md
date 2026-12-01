## Mobbin pass: spaces

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_sections` (web) and `search_screens` (iOS and web, mode deep), 2026-11-30. Links are exactly as the tools returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass. Filter: luxury, editorial, photography-led; no sale banners, countdowns, free-shipping bars, promo fields above totals or equal-card grids.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| IKEA (Kreativ) | iOS | https://mobbin.com/screens/1b558b21-0a36-49cd-8f3e-80cfd5d74e18?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "My scans & designs" and "Showrooms" tabs; a room as a plan-view card with name, date and "1 design"; a second card in an "Unable to process" state | TAKE: prompt ref, re-opened. Plan view, name, date and design count per room, with a real failed state on the card. Refuse the stock header photo. |
| IKEA (Kreativ) | iOS | https://mobbin.com/screens/ed5fc70f-d33a-4852-9348-c23f595374b0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A processed room card reading "Your room is ready to design" with one Design this room action | TAKE: the ready state lives on the card itself. Refuse "Congratulations!" and the blue. |
| IKEA (Kreativ) | iOS | https://mobbin.com/screens/7bcf6f9c-a854-4912-9061-3469e1039eb7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Room detail: plan view, date, "10 products", delete, duplicate, share, Edit design, "Shop this design" total, item lines, Add room to cart | TAKE: a saved room totals its pieces and offers one action for the whole room. Refuse superscript cents and the round cart buttons on every line. |
| Savee | iOS | https://mobbin.com/screens/0bc07992-3a16-4e25-8071-b39de5ca7c79?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Board: title, save count, a sub-board row, then images edge to edge at mixed sizes | TAKE: prompt ref, re-opened. A board opens straight into its images. Refuse the dark-only treatment. |
| Pinterest | iOS | https://mobbin.com/screens/c4b40403-be19-4db7-8b96-30c40285bbaa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Created and Saved tabs; each board cover is one large and two small images, name, pin count and age | TAKE: a cover mosaic previews a board's contents; count and age help find an old room. |
| AllTrails | iOS | https://mobbin.com/screens/3e8eac51-66a9-4c5d-b558-c6e011f702b7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved lists with a "Last updated" sort, mosaic or single-photo covers with counts, a "List deleted" toast | TAKE: sort by last updated and a toast after delete. Refuse the floating pill tab bar. |
| Tripadvisor | iOS | https://mobbin.com/screens/db3f06a4-96bf-4dc3-ba20-65d41147443f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved trip with a "Trip Cash $5.00" promo card above the saved items, heart overlays and tag chips | REJECT: a promotion inserted into the buyer's own saved list. |

Queries used:
- `IKEA Kreativ saved rooms designs list` (search_screens, ios, limit 6)
- `saved boards collection screen in an inspiration app` (search_screens, ios, limit 6)
- `Savee board with saved images` (search_screens, ios, limit 4)
