## Mobbin pass: notifications

Routes: web `/notifications`; mobile `notifications`. Settings for which notifications arrive belong with `/account`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Filter: only events about the person's own orders, consultations, messages and saved pieces; no marketing in the list; unread is one dot.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Meetup | Web | https://mobbin.com/screens/f73ef774-f449-42d0-a86b-519cfc981700?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Title with "Mark all as read" on the right, rows grouped under Today and This Week, each with a thumbnail, one sentence, relative time and an unread dot | TAKE: date groups, one sentence per event, a single unread dot, mark-all at the title row. Refuse its "Last chance" rows (see Refused). | `Heading` + `LinkButton`, `List` with group headings, `NotificationPreview` rows, `Timestamp` |
| WeTransfer | Web | https://mobbin.com/screens/79e91fb2-ae7b-45ef-baab-b4cc302d5405?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Notification settings: sections of rows, each a title, one line of explanation and a switch; account nav on the right | TAKE: for the settings side, one switch per event with a sentence saying when it fires. | `List` rows with `Switch`, `Text`; `Nav` from `@acme/ui/html` |
| Perplexity | Web | https://mobbin.com/screens/ccbe5d02-9715-4083-9575-6bb01b057442?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Notification categories, each with a channel select (email, browser) | TAKE: one row per category with a channel choice, in place of a switch per channel. | `List` rows with `Select` |
| Doji | iOS | https://mobbin.com/screens/9f19a3d5-199a-4c94-ab9a-7dd94545b1cd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Rows: unread dot, one sentence with relative time, product thumbnail on the trailing edge | TAKE: dot, sentence, piece thumbnail. | `NotificationPreview`, `Image` |
| ASOS | iOS | https://mobbin.com/screens/a53c497e-d3d8-4445-8d04-d45258a81d92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Unread count in the title subtitle, a "New" section header, then rows | TAKE: the unread count goes in the subtitle, not on rows. Its row copy is refused below. | `Heading` + `Text` |
| Fresha | iOS | https://mobbin.com/screens/30808d0c-ebc8-46b5-91af-6bf7d456f01e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Type filter chips under the title, order row with thumbnail, date, status and one trailing View button | TAKE: filter by type (orders, consultations, messages); one trailing action per row. | `FilterBar`, `Button` (ghost) |
| Clubhouse | iOS | https://mobbin.com/screens/8fea31c0-7781-42a8-b758-1d6a6e1e04fc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Event sentence with time, then a card for the related object with one action | TAKE: sentence above, the order or consultation card below with one action. Its survey item is refused. | `Text` + `Card` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| GetYourGuide | Web | https://mobbin.com/screens/c6695591-26d3-4f10-9676-7be69eab5e3c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Updates modal of deals, "don't miss out" prompts and app-install pushes with emoji | REJECT: marketing as notifications, in a modal over the page. |
| Google Ads | Web | https://mobbin.com/screens/0f93b297-8590-4805-97ac-88cb7dbd1b2b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Long table of topics, several marketing topics switched on by default | REJECT: default-on marketing topics. |
| Meetup | Web | https://mobbin.com/screens/f73ef774-f449-42d0-a86b-519cfc981700?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Last chance: get your spot" rows among the real events | REJECT: urgency copy in the list. The list structure is adopted above. |
| Venmo | iOS | https://mobbin.com/screens/c822dfa2-e40a-4d8c-9acf-85438744ec55?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A notifications page of product upsells with "Get the card" and "Not now" | REJECT: upsells posing as notifications. |
| Wolt Delivery | iOS | https://mobbin.com/screens/2c20cbcb-0360-4358-9c7f-7ddfc01a4c0d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "All caught up" followed by a feed of discount cards | REJECT: the empty state turned into a promo feed. ATELIER's empty state is one line and stops. |
| ASOS | iOS | https://mobbin.com/screens/a53c497e-d3d8-4445-8d04-d45258a81d92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "It's selling fast!" row | REJECT: scarcity push. |

Also returned and not logged: Zillow (saved-search subscriptions, not notifications).

### Patterns refused
- Deals, upsells and app-install prompts as notifications (GetYourGuide, Venmo).
- Urgency and scarcity copy (Meetup, ASOS).
- Marketing topics on by default (Google Ads).
- A promo feed in the empty state (Wolt).

### Queries used
- `notifications page listing account and order updates` (web, limit 6).
- `shopping app notifications activity list` (ios, limit 6).
