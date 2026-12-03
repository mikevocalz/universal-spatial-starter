# Notifications: Mobbin references

Route: `/notifications`. Source sheet: [docs/design/mobbin/notifications.md](../../mobbin/notifications.md), pulled 2026-12-02 (seven adopted, six refused). No new pull. Structure only.

The route has no data source yet (no notification feed collection or endpoint in `packages/payload` at this commit), so the screen ships its empty state. The references below set what the empty state promises and what the list will be when the feed lands.

## Adopted

| App | Link | What ATELIER takes |
|---|---|---|
| Meetup (web) | https://mobbin.com/screens/f73ef774-f449-42d0-a86b-519cfc981700 | Date groups, one sentence per event, one unread dot (for the future list) |
| Doji (iOS) | https://mobbin.com/screens/9f19a3d5-199a-4c94-ab9a-7dd94545b1cd | Dot, sentence, piece thumbnail |
| Wolt Delivery (iOS), as a refusal that shapes the empty state | https://mobbin.com/screens/2c20cbcb-0360-4358-9c7f-7ddfc01a4c0d | The empty state is one sentence and one exit, never a promo feed |
| Fresha (iOS) | https://mobbin.com/screens/30808d0c-ebc8-46b5-91af-6bf7d456f01e | One trailing action per row (future list) |

## Refused

| App | Link | Why |
|---|---|---|
| GetYourGuide (web) | https://mobbin.com/screens/c6695591-26d3-4f10-9676-7be69eab5e3c | Deals and app-install prompts as notifications |
| Venmo (iOS) | https://mobbin.com/screens/c822dfa2-e40a-4d8c-9acf-85438744ec55 | Upsells posing as notifications |
| ASOS (iOS) | https://mobbin.com/screens/a53c497e-d3d8-4445-8d04-d45258a81d92 | "It's selling fast!" scarcity rows |
