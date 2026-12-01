## Mobbin pass: notifications

Redesign pass, 2026-11-30. Covers the in-app list and notification preferences. Source: Mobbin MCP `search_screens`, iOS and web, deep mode. URLs are exactly as the tool returned them. Judged from the low-res previews.

Filter: ATELIER sends few notifications and each one is about the buyer's own order, consultation or saved room. Nothing that says "selling fast", no deal tabs, no badge counts on categories.

### In-app list

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Woolworths | iOS | https://mobbin.com/screens/937e843d-b326-4d1d-bfbf-db18338418a4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Grouped "New" and "This week"; each row is a bold status line, one sentence with the delivery window, a "View order details" link and a time; unread dot | TAKE: status line, the delivery window written out, one link to the order. Fits the four-hour delivery window. Refuse the emoji and green links. |
| TikTok | iOS | https://mobbin.com/screens/4fc39a61-267c-413c-8924-0788da19c60e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Shop updates": Refund issued and Order placed rows with a plain sentence, time, and a small thumbnail of the item | TAKE: a thumbnail of the actual piece under the order row, so the buyer sees which sofa. Refuse the long numeric order id in the sentence. |
| UNIQLO | iOS | https://mobbin.com/screens/b901d658-db71-4114-bda2-ea5796b2c90d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sale strip, survey carousel, tabs Messages / News / Orders; Orders tab shows "Order cancelled" with photograph, quantity and total | REJECT: sale strip and survey carousel above the list. An Orders filter is useful; the rest is noise. |
| eBay | iOS | https://mobbin.com/screens/117210f0-81f5-4774-9acb-cf236649d713?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Filter chips (All, Important, Buying, Selling); "eBay LIVE" promotions mixed with "Payment failed" and a deals nudge | REJECT: marketing rows interleaved with a payment failure. Account problems must never share a list with promotions. |
| Shopee | iOS | https://mobbin.com/screens/ffcaebc8-44af-4163-a1b6-a4bac99b1f64?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Category rows (Promotions, Live, Finance, Shopee updates) with red count badges, then order updates with banner thumbnails | REJECT: badge counts and promotion categories. |
| ASOS | iOS | https://mobbin.com/screens/a53c497e-d3d8-4445-8d04-d45258a81d92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "1 unread"; one row on a blue highlight: "It's selling fast!" about a saved item, with photograph | REJECT: scarcity copy about a saved piece. The large photograph per row and the "1 unread" subtitle are fine. |
| Best Buy | iOS | https://mobbin.com/screens/00ce889a-4c82-4a10-acbc-4f725dea3bf5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Tabs All / Alerts & Updates / Deals & Offers, welcome box, a "Drops" product row, "Showing notifications from the last 14 days", "Manage communications" link top right | REJECT: deals tab and drop promotion. Keep two small ideas: the retention note at the foot and the "Manage communications" link from the list to preferences. |

### Preferences

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Pi | web | https://mobbin.com/screens/b34c5d8e-725b-4a1e-8d94-dbb854699a9e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Warm cream ground, serif "Notifications" heading, a note that push applies to this browser, four toggles each with a one-line description; left settings index | TAKE: closest in tone to ATELIER. Warm ground, serif head, every toggle explains itself in one line. Refuse the bright green toggle colour. |
| Delphi | web | https://mobbin.com/screens/d4fb7553-fbaf-44a5-968d-59f4abc1211c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Sent via email to [address]" under the heading; ruled toggle rows; "Product & Marketing Emails" off by default | TAKE: name the address the mail goes to, and ship marketing off. Refuse the orange. |
| Loom | web | https://mobbin.com/screens/c95bcf7b-83eb-46e8-b762-c711560b4f66?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Notify me when..." table: one row per event, Desktop and Mobile columns of toggles, "Turn off all" per column | TAKE: one row per event with Email and Push as columns, plus "Turn off all" per channel. Refuse the zebra rows and purple. |
| Hashnode | web | https://mobbin.com/screens/497c2750-dbd3-4f34-85b8-83decfed88c7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Grouped sections (Engagement, Content performance, Communication) under hairline rules; toast "Notification disabled" confirming the change | TAKE: groups by subject (Orders and delivery, Consultations, Studio+, Journal) and a single toast confirming each save. |
| Later | web | https://mobbin.com/screens/8b195bbf-955e-4fdc-84a3-a6f9def55c95?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Email and Push sections of black toggles; three green toasts stacked over the header after three changes; trial counter | REJECT: stacked toasts cover the page; one toast replaces the last. |
| Digg | web | https://mobbin.com/screens/4cc52797-1e0a-4716-8317-30a6da8e0426?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Settings tabs, blue toggles, a Save button per section, per-community dropdown (In app, Push, None) | REJECT: Save buttons on toggles; a toggle saves itself. The per-item channel dropdown is a fallback if columns do not fit on phones. |

### Count

13 references: 6 TAKE, 7 REJECT (list: 2 TAKE, 5 REJECT; preferences: 4 TAKE, 2 REJECT). The list has only two TAKE references from this pull; the Airbnb inbox and Hims list in the redesign prompt cover thread-style messages.

### Queries used

- `shopping app notifications list screen with order updates` (ios, limit 7, deep)
- `notification preferences settings page with email and push toggles per category` (web, limit 7, deep)
