## Mobbin pass: inbox and conversation

Routes: web `/inbox`, `/inbox/[id]`; mobile `inbox`, `inbox/[id]`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Filter: a thread with the studio is about one order, consultation or piece; the topic leads, the person and the record sit beside it; no ads in the list.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Fresha | Web | https://mobbin.com/screens/bdceb00f-dcbb-48e0-9257-3127a05eaf5d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Three panes: thread list with Open and Closed tabs, the thread with an "Appointment booked" system line and a View appointment link, a contact pane on the right | TAKE: open and closed threads as two tabs; the booking shows inside the thread as a system line linking to its record. | `AdaptivePanes` from `@acme/ui/adaptive-panes`, `SegmentedControl` (Open, Closed), `Text` system line with `LinkButton` |
| Givingli | Web | https://mobbin.com/screens/d6e333ee-841e-438e-b372-c54fded1439f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Two panes: list with avatar, name, date and preview; thread with an image card message and a composer with Send | TAKE: the simplest two-pane split: list left, thread right, composer pinned to the bottom of the thread. | `AdaptivePanes`, `List`, `Avatar`, `Textarea` + `Button` |
| Quo | Web | https://mobbin.com/screens/166765a7-212b-45f5-b755-7d79ae4ab9c9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | List with Open, Unread and Unresponded filters; thread with a date divider and "Thread resolved" marker; contact details pane | TAKE: a date divider in the thread and an explicit resolved marker. Refuse its workspace-limit banner. | `FilterBar`, `Timestamp` divider, `StatusRow` |
| Ro | iOS | https://mobbin.com/screens/56bddd42-9d5e-4e2f-99f1-d0b08849ec3c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "All message threads": title, one-line subtitle, thread card with a status chip, topic, avatars, last-message preview and day | TAKE: the topic anchors each card (order number, consultation), status chip on top, preview under it. | `Card`, `Badge`, `Text`, `Timestamp` |
| talabat | iOS | https://mobbin.com/screens/a9c994fb-339a-4d20-8421-65ba9671abc9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Live-agent thread: status line at the top, agent name and time under each bubble, composer with attach and send | TAKE: who and when under every message; attach left, send right. | `Text`, `Timestamp`, `IconButton` (attach), `Button` |
| Swiggy | iOS | https://mobbin.com/screens/15ecfc7b-ef58-4632-a6a0-4f8797305d50?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Chat ending in a centred "Conversation closed" marker, no composer | TAKE: a closed thread says so and drops the composer. | `Text` marker; composer unmounted |
| DoorDash | iOS | https://mobbin.com/screens/3f6e3829-e114-445f-9ece-08aba784f74a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "End" as a text action top right, timestamps under bubbles, photo and library buttons beside the composer | TAKE: photo attach inline with the composer for delivery-damage photos. | `IconButton`, `DropZone` on web |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Expensify | Web | https://mobbin.com/screens/f742e5a3-772f-4285-bdc5-8faeca1f79e4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Inbox rows with coloured Task and Pay pills, a decorative illustration behind the thread, reaction bar | REJECT: action pills on every row and decoration behind the messages. |
| Contra | Web | https://mobbin.com/screens/3f75114d-c78b-4ee8-a654-25cb1bead98e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Inbox with a Marketing tab and unread counts, a "Post a job for free" promo card in the nav | REJECT: marketing messages mixed into the inbox and a promo card beside it. |
| LinkedIn | iOS | https://mobbin.com/screens/6e19e456-f63c-4a38-a35c-1ed52e747828?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sponsored threads mixed among real ones, count badges on every row | REJECT: ads posing as messages. |
| AllTrails | iOS | https://mobbin.com/screens/d42c6e48-b2ac-46e0-9181-d3d59f6a8241?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Privacy consent buried in the first bot bubble, repeated rate-the-chat cards | REJECT: consent inside chat copy and feedback cards stacking up in the thread. |

Also returned and not logged: Superhuman Mail (email client, three-pane but not a support thread), Rover support modal (kept out; a single-row list says little).

### Patterns refused
- Ads or marketing messages in the inbox (LinkedIn, Contra).
- Coloured action pills and unread counts on every row (Expensify, LinkedIn).
- Consent or survey prompts inside the thread (AllTrails).

### Queries used
- `customer messages inbox with conversation thread open` (web, limit 6).
- `shopping app customer support inbox message list` (ios, limit 6).
- `customer support chat conversation thread with a store` (ios, limit 6).
