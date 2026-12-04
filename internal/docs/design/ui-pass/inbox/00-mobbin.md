# Inbox: Mobbin references

Routes: `/inbox`, `/inbox/[id]`. Source sheet: [docs/design/mobbin/inbox.md](../../mobbin/inbox.md), pulled 2026-12-02 through the Mobbin MCP. That sheet has eleven logged screens, so no new pull was needed (the W3 rule asks for one only under three). Structure only; no visuals or copy are borrowed.

## Adopted

| App | Link | What ATELIER takes | Where it lands |
|---|---|---|---|
| Ro (iOS) | https://mobbin.com/screens/56bddd42-9d5e-4e2f-99f1-d0b08849ec3c | The topic anchors each thread row; preview under it; one unread mark | `ConversationRow`: subject first, the other person second, two-line preview, `StatusDot tone="ink"` for unread |
| talabat (iOS) | https://mobbin.com/screens/a9c994fb-339a-4d20-8421-65ba9671abc9 | Who and when above every message | `MessageItem` meta line: author or "You", then `formatWhen` |
| Swiggy (iOS) | https://mobbin.com/screens/15ecfc7b-ef58-4632-a6a0-4f8797305d50 | A closed thread says so and drops the composer | `threadCopy.closed`; composer not mounted when `status === 'closed'` |
| Fresha (web) | https://mobbin.com/screens/bdceb00f-dcbb-48e0-9257-3127a05eaf5d | Bookings appear in the thread as a centred system line | `MessageItem` `kind === 'system'` |
| Givingli (web) | https://mobbin.com/screens/d6e333ee-841e-438e-b372-c54fded1439f | Composer under the thread: field, then Send | Composer `Textarea` + solid Send |

## Refused

| App | Link | Why |
|---|---|---|
| Expensify (web) | https://mobbin.com/screens/f742e5a3-772f-4285-bdc5-8faeca1f79e4 | Coloured action pills on every row; decoration behind messages |
| LinkedIn (iOS) | https://mobbin.com/screens/6e19e456-f63c-4a38-a35c-1ed52e747828 | Sponsored threads and count badges in the list |
| Contra (web) | https://mobbin.com/screens/3f75114d-c78b-4ee8-a654-25cb1bead98e | Marketing tab and a promo card beside the inbox |

## Deferred

The two-pane list-and-thread split (Fresha, Givingli) needs `AdaptivePanes` and a route that renders both; `/inbox/[id]` is its own route today and back-navigation is browser history. Recorded as a W4/W7 follow-up, not built in this pass.
