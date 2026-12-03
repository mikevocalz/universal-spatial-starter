# Wishlist: Mobbin references

Routes: web `/wishlist` (H1 "Saved"), mobile `(tabs)/wishlist`.

Source sheet: `docs/design/mobbin/wishlist.md` (Mobbin MCP, 2026-12-02). Its coverage note applies: no furniture retailer's saved list came back; references are travel, property and fashion, used for list structure. Links copied as written. Structure only.

## Adopted

| App | Platform | Link | Pattern | What W3 has |
|---|---|---|---|---|
| ZARA | Web | https://mobbin.com/screens/51153b34-429f-4b9f-97cc-bb261245612c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Image grid, one action per piece | `WishlistCard`: photo `aspect-[4/5]`, name, price, one `Button variant="ghost" size="sm"` "Remove from wishlist". The list-management column is not built |
| Insight Timer | iOS | https://mobbin.com/screens/21622d13-f97b-425c-aced-b7728bce5a58?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | For a short list, one large image card per piece with its facts grouped | Cards `md:w-72` in a wrapping row, one column on phones |
| ASOS | iOS | https://mobbin.com/screens/6eda0d8e-d6b6-4f4c-a63a-7b12e8f83a8c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Rows with image, price, title; boards as a second tab | Image, title and price kept; boards (rooms), search within saves and move-to-bag are not built |
| Zillow | Web | https://mobbin.com/screens/e8873bd6-5cf6-41d2-a92b-55977682d943?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Count and one filter above the grid | Not built: no count or filter |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Dribbble | Web | https://mobbin.com/screens/6d6056ef-d8e3-4287-9ed0-fde7cdc6f3ea?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A filled primary button on every row: each card's remove action is ghost |
| GetYourGuide | Web | https://mobbin.com/screens/7a16f9bf-432b-40e1-8ca0-b1da9c1a3dd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Likely to sell out" badges and a nag bar |
| Swiggy | iOS | https://mobbin.com/screens/3a95e70c-e530-4879-8460-a6c42c28cfe3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Discount badges, struck prices, promo banner |
| Klook | iOS | https://mobbin.com/screens/a2ce3a69-dade-4efe-ac67-2b26a9039e92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Price alerts and urgency counts |
