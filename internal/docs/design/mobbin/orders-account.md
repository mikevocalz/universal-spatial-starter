## Mobbin pass: orders, track and account

Routes: web `/orders`, `/orders/[id]`, `/track`, `/account`; mobile `orders`, `orders/[id]`, `track`, `account/*`.

Sources:
- "From the spec" rows: pulled 2026-12-02 on web and written into `ATELIER_UI_CONSISTENCY_PROMPT.md` ("MOBBIN REFERENCES ALREADY PULLED"). Links copied exactly as the spec gives them; judged by the spec author from previews. Probed on 2026-12-02 in this lane: each returns HTTP 200.
- iOS rows: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`, run by a research subagent with the raw output logged. URLs exactly as the tool returned them.

Structure only. Filter: status and date first, the receipt after, help at the end; nothing sold under a receipt.

Coverage note: the iOS order lists come from food and grocery delivery. Use them for row grouping and action placement, not for delivery-window logic; made-to-order furniture runs in weeks.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Selfridges | Web | https://mobbin.com/screens/b8be453c-f842-4306-981d-fbccf00e27a5 | From the spec: order detail | TAKE: account side nav, a status, total and date strip, delivery details in a four-column grid. | `Nav` from `@acme/ui/html` in an `Aside`; `KeyValueList`; `DescriptionList` grid |
| Hims | Web | https://mobbin.com/screens/aca01dde-d55c-451a-a700-ae5641790d70 | From the spec: orders | TAKE: one rounded card per order with a status band. | `Card` with `StatusRow` |
| Faire | Web | https://mobbin.com/screens/ab5baf37-7bdc-4fd0-a998-c1681fff4b5c | From the spec: orders | TAKE: status and date filters, search on the right. Chips stay at control radius, never pills (decision 2). | `FilterBar`, `SearchBar` |
| Walmart | Web | https://mobbin.com/screens/5e065c4f-8fe4-46df-a389-b617f9e11ef5 | From the spec: order detail | TAKE: four-step delivery tracker; use on `/track`. | `Timeline` from `@acme/ui/elements` (horizontal) |
| Shop | iOS | https://mobbin.com/screens/cb7cde8c-409c-4c74-859d-02a7e4d07455?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Each order card has the item, a status sentence ("Expected by ..."), a progress bar and a thumbnail; "View archived orders" at the bottom | TAKE: status sentence plus progress in each card; delivered orders move behind an archive link. | `Card`, `Text`, `ProgressBar` from `@acme/ui/progress`, `Image`, `LinkButton` |
| DoorDash | iOS | https://mobbin.com/screens/cc977692-11b5-4b10-9073-c25d1869ed20?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Orders under date headers, filter chips, secondary actions (Receipt, Reorder) under each row | TAKE: date-grouped list; per-order actions under the row, not only in the detail. | `List` with section headers, `FilterBar`, `Button` (ghost) |
| Blue Apron | iOS | https://mobbin.com/screens/d1a35bd9-27c7-4dde-b80f-c96699e5a286?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Upcoming and Past tabs; card with date, order number, four-step tracker, estimate and photo | TAKE: upcoming vs past split, tracker inside the upcoming card. Refuse the referral card under it. | `SegmentedControl`, `Card`, `Timeline` |
| On | iOS | https://mobbin.com/screens/13af3b08-cbfb-4fc2-bc0d-ab7e6954a7b5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Order number with copy, date and status side by side, the item, a vertical timeline with an explanation under each step, address, totals | TAKE: top to bottom: header facts, item, timeline with a line of explanation per step, address, money. | `CopyButton`, `KeyValueList`, `Timeline` (vertical) |
| ZARA | iOS | https://mobbin.com/screens/d1df2138-5ed6-4503-a009-0471cc8bc2b9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Order number, purchase date, estimated delivery date above horizontal status steps, item, collapsible address and payment | TAKE: estimated delivery above the steps. | `Timestamp`, `Timeline`, `Collapsible` |
| Ro | iOS | https://mobbin.com/screens/a4d63257-4ce5-404a-8d75-dda5f782f452?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Activity timeline, shipping details, then "View payment details" and "Contact us" stacked | TAKE: payment and support links close the order detail. | `List` of `LinkButton`s |
| ZARA | iOS | https://mobbin.com/screens/ba59ab5f-11b1-410b-a9f9-71bebf5414ea?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Account: help and settings top right, a favourites image strip, numbered index (purchases, returns, favourites, details, stores, location, notifications) | TAKE: account as one plain index under a saved-pieces strip, Stores as a top-level row. | `CardSlider` strip, `List` index, `IconButton`s |
| ASOS | iOS | https://mobbin.com/screens/cdcdd6d0-d33e-4838-8266-d1ee99008faf?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Account: avatar and greeting, then My orders, My returns, Need help, My details | TAKE: orders and returns as the first two rows. Refuse the loyalty banner above them. | `Avatar`, `List` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Amazon | Web | https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d | From the spec: order details | REJECT: recommendations under a receipt. |
| talabat | iOS | https://mobbin.com/screens/16d8feef-1ce6-41cd-8e5e-5b3f7e1650fa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Tracking: ETA card, then a points banner and a flash-sale rail | REJECT: promotions under live tracking. |
| talabat | iOS | https://mobbin.com/screens/f3e9403c-5f91-4470-9e67-a1272da14bf4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Account: promo banner and perk tiles above the rows; rewards listed before orders | REJECT: promotions ranked above orders. |
| DoorDash | iOS | https://mobbin.com/screens/56466f27-f7de-497c-8ae9-0fe1e38e9106?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Receipt followed by a gift-card rail and a credits banner | REJECT: cross-sell under the receipt. |

### Patterns refused
- Anything sold under a receipt or a tracker (Amazon, talabat, DoorDash).
- Rewards and promotions above orders in the account index (talabat; the ASOS loyalty banner).

### Queries used
- Spec rows: see the spec; not re-run.
- `shopping app orders list and order tracking screen` (ios, limit 6).
- `shopping app order detail with delivery status timeline` (ios, limit 6).
- `shopping app account overview screen` (ios, limit 6).
