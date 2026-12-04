## Mobbin pass: checkout

Routes: web `/checkout`, `/checkout/confirm-order`; mobile `checkout`, `checkout/confirm-order`.

Sources:
- "From the spec" rows: pulled 2026-12-02 on web and written into `ATELIER_UI_CONSISTENCY_PROMPT.md` ("MOBBIN REFERENCES ALREADY PULLED"). Links copied exactly as the spec gives them; judged by the spec author from previews. Probed on 2026-12-02 in this lane: each returns HTTP 200.
- iOS rows: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`, run by a research subagent with the raw output logged. URLs exactly as the tool returned them.

Structure only. Filter: the review step holds the order and nothing else; no add-ons, promo rows or savings banners between the total and the button.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Apple | Web | https://mobbin.com/screens/34913073-39e7-408f-9f1b-827dee14ce47 | From the spec: checkout review | TAKE: sections split by hairlines, a Change link per section, a lot of white. | `Section` per step from `@acme/ui/html`, `KeyValueList`, `LinkButton` (Change) |
| Uber Eats | Web | https://mobbin.com/screens/12575712-adec-4c9b-b208-58e290e44e56 | From the spec: checkout | TAKE: two columns of rounded cards, full-width dark primary button, order total card on the right. | `Card` per block, `Button` (solid, full width), `AdaptivePanes` from `@acme/ui/adaptive-panes` for the two columns |
| HubSpot | Web | https://mobbin.com/screens/3edc8bb7-d454-48b3-b364-2d1098a191a8 | From the spec: checkout | TAKE: summary column stays beside the form. | `Aside` from `@acme/ui/html` holding the summary `Card` |
| ZARA | iOS | https://mobbin.com/screens/3ce5c2d6-0f60-4dd1-9a1a-a2342ad5983b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Item block, then collapsible shipping address and payment, then itemised lines and total, one action at the bottom | TAKE: order on phones is item, where, how you pay, totals; each section collapses. | `Collapsible` per section, `KeyValueList`, one `Button` |
| On | iOS | https://mobbin.com/screens/5e9fc345-476d-49af-992e-d7cdc67f2c8d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Confirmation above one Order details card: contact, address, method, payment, billing, estimated delivery; "Need help? Contact us" below | TAKE: for `confirm-order`, one card stacks every fact in a fixed order with the delivery estimate last and help outside the card. | `Card` + `DescriptionList` from `@acme/ui/html`, `LinkButton` (help) |
| IKEA | iOS | https://mobbin.com/screens/e78abf97-7579-475e-a319-2c6f37f1f217?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Contact fields, then an order summary grouped as Products, Services, Discounts, a rule, then Total | TAKE: delivery and assembly services get their own line group, separate from products. | `KeyValueList` per group with `Heading` |
| Etsy | iOS | https://mobbin.com/screens/7ec6f0e3-81fd-4f93-bc82-7a16445e756b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Review items grouped by seller; overflow menu with "Add a note for this seller"; fulfilment note under each item | TAKE: a note action for delivery instructions (white-glove, stairs, access) and the fulfilment line right under the item. | `Menu`, `Textarea` in `ResponsiveDialog` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Amazon | Web | https://mobbin.com/screens/77d5799f-c8ac-4df9-b91e-105018fbfc87 | From the spec: secure checkout | REJECT: dense legal copy inside the flow. |
| Shop | iOS | https://mobbin.com/screens/5e293adb-39fd-4547-be91-432b8bd15b09?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | SMS consent text, a "most loved" add-on carousel, Add discount and Total savings above Pay | REJECT: cross-sell and a discount row inside review. |
| Grab | iOS | https://mobbin.com/screens/a7367370-fd62-455a-b945-4aebffaef022?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Add-another-purchase checkbox and a promo row between the total and Continue | REJECT: upsell and promo between total and confirm. |
| Blue Apron | iOS | https://mobbin.com/screens/75442411-faf3-4843-bded-f06051c5a100?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Total, then a survey, a "You saved" banner and a subscribe-and-save card | REJECT: savings banners and a subscription upsell under the total. |
| Starbucks | iOS | https://mobbin.com/screens/1d48cfd9-9893-4d01-b43f-816cd192e596?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Rewards chips and a "You may also like" rail between line items and totals | REJECT: cross-sell rail inside review. |

### Patterns refused
- Cross-sell carousels and add-on checkboxes in the review step (Shop, Grab, Starbucks).
- Promo, discount and savings rows next to the total (Shop, Grab, Blue Apron).
- Legal paragraphs inside the flow (Amazon).

### Queries used
- Spec rows: see the spec; not re-run.
- `shopping app checkout review order screen` (ios, limit 6).
- `fashion retail checkout with shipping address, delivery method and payment summary` (ios, limit 6).
