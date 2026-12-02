# Order details: Mobbin references

Route `/orders/[id]`, `OrdersScreen mode="detail"` → `OrderDetail`. Source: `docs/design/mobbin/orders-account.md`. Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| Selfridges | https://mobbin.com/screens/b8be453c-f842-4306-981d-fbccf00e27a5 | A status, total and date strip at the top; details in a grid | First `Card`: `DescriptionList` with Status, Placed, Total, Order number, wrapping to four across or two by two |
| On | https://mobbin.com/screens/13af3b08-cbfb-4fc2-bc0d-ab7e6954a7b5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Header facts, item, timeline with a line of explanation per step, then money | Strip, "In this order" card, "Delivery" card with the tracker and its note on the current stop |
| ZARA | https://mobbin.com/screens/d1df2138-5ed6-4503-a009-0471cc8bc2b9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Status steps above the shipment facts | Tracker, then shipments with tracking numbers |
| Ro | https://mobbin.com/screens/a4d63257-4ce5-404a-8d75-dda5f782f452?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Links close the detail | "Back to my orders" text link at the foot |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Amazon | https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d | Recommendations under the receipt |
| DoorDash | https://mobbin.com/screens/56466f27-f7de-497c-8ae9-0fe1e38e9106?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cross-sell under the receipt |

## Not adopted

Selfridges' account side nav: the storefront shell has no account rail on web today; the footer and masthead carry the account links.

## Re-check after build

`order-detail-4--signed-in--1440--light.png`: strip, items card, delivery card with tracker and tracking link, then the back link. No cross-sell.
