## Mobbin pass: wishlist

Routes: web `/wishlist`; mobile `(tabs)/wishlist`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Filter: saved pieces are a calm list the person curates (by room, by project); no price-drop or urgency signals.

Coverage note: no furniture retailer's saved list came back. The web references are travel, property and fashion; the iOS ones are mostly travel and experience apps, ASOS being the one retailer. Use them for list structure, not for product logic.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| ZARA | Web | https://mobbin.com/screens/51153b34-429f-4b9f-97cc-bb261245612c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Named list title in a left column with Create list, Select, List settings and Share; image grid with an Add button under each piece | TAKE: list management actions live in one quiet column, away from the pieces; each piece has one action (add to bag). | `Aside` from `@acme/ui/html` with `LinkButton`s; grid of `Card` + `Image` + `Button` (outline) |
| Tripadvisor | Web | https://mobbin.com/screens/1b7efb47-b9d0-4b3b-8b34-f2602ea8dc3d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Side panel over the page: editable list name with Save, "View trip", item count, rows with thumbnail and Remove, "Create a new trip" pinned at the bottom | TAKE: saving from a product opens a panel that names the list and lists its rows; create-new is the panel's footer. | `BottomSheet` (side sheet on wide), `TextField`, `List` rows with `Image` and `Button` (ghost) |
| Zillow | Web | https://mobbin.com/screens/e8873bd6-5cf6-41d2-a92b-55977682d943?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "8 favorites" summary with a split count, a Showing filter, Compare checkbox on each card, Remove menu with "remove all" option | TAKE: the count and a single filter above the grid; a select mode for removing several at once. | `Heading` + `Text`, `Select`, `Checkbox` per card, `Menu` |
| Mercor | Web | https://mobbin.com/screens/47928cc2-3f16-424d-a1f8-815c276b6b38?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved tab with a count, rows each ending in "Saved on" and a date | TAKE: the saved date as the trailing detail of each row. | `Timestamp` at the row end |
| ASOS | iOS | https://mobbin.com/screens/6eda0d8e-d6b6-4f4c-a63a-7b12e8f83a8c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Select top right; All items and Boards tabs; search inside saves; sort; count; rows with image, price, title, overflow menu and a move-to-bag action | TAKE: flat list and boards (rooms) as two tabs, search within saves, move-to-bag on each row, edit through Select. | `SegmentedControl` (All, Boards), `SearchBar`, `List`, `Menu`, `Button` |
| Airbnb | iOS | https://mobbin.com/screens/b1d8c05b-1ef0-45cd-b8cf-7a17c295c3cf?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Save to wishlist" sheet over the detail page: row of existing lists with counts, Create wishlist at the bottom | TAKE: saving asks which board (room or project), with create-new as the footer action. | `BottomSheet`, `CardSlider` row of boards, `Button` |
| Mindtrip | iOS | https://mobbin.com/screens/8382410d-94b6-4834-874d-ee4e9c6b660f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Save confirmed by a toast; list title with count; an Add note field under each saved item; an empty add tile closes the grid | TAKE: a note per saved piece ("for the reading corner") and a toast for the save. | `Toast`, `Textarea` (inline note) |
| Insight Timer | iOS | https://mobbin.com/screens/21622d13-f97b-425c-aced-b7728bce5a58?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large single-column image card: title, host, then a price and date row under a rule | TAKE: for a short list, one large image card per piece with its facts grouped under a rule. | `EditorialCard` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| GetYourGuide | Web | https://mobbin.com/screens/7a16f9bf-432b-40e1-8ca0-b1da9c1a3dd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved activities with star ratings, "Likely to sell out" badges and a coloured "Add dates" nag bar | REJECT: urgency badge and a nag bar over a saved list. Its Rename and Delete list menu is fine and matches ZARA. |
| Dribbble | Web | https://mobbin.com/screens/6d6056ef-d8e3-4287-9ed0-fde7cdc6f3ea?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved designers, each with a filled "Get in touch" button, a PRO badge and skill chips | REJECT: a primary button on every row; one CTA per view. |
| Swiggy | iOS | https://mobbin.com/screens/3a95e70c-e530-4879-8460-a6c42c28cfe3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Wishlist tiles with percentage off, struck prices and a free-delivery banner | REJECT: discount badges and a promo banner on saved items. |
| Klook | iOS | https://mobbin.com/screens/a2ce3a69-dade-4efe-ac67-2b26a9039e92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Favourites and Price alerts tabs; booked counts, ratings and "Price alert" badges | REJECT: price alerts and urgency counts turn the list into deal tracking. |

### Patterns refused
- Urgency and scarcity badges on saved pieces (GetYourGuide, Klook).
- Discount badges, struck prices and promo banners (Swiggy, ZARA's red sale tag on one tile).
- A filled primary button on every row (Dribbble).

### Queries used
- `online store wishlist saved items page` (web, limit 6).
- `shopping app wishlist saved items screen` (ios, limit 6).
