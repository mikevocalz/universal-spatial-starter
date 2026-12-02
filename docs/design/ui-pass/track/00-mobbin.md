# Track delivery: Mobbin references

Route `/track`, `OrdersScreen mode="track"`: open orders only (not delivered, not cancelled). Source: `docs/design/mobbin/orders-account.md`. Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| Walmart | https://mobbin.com/screens/5e065c4f-8fe4-46df-a389-b617f9e11ef5 | Four-step delivery tracker | `Tracker`: placed, packed, on its way, delivered, in every card |
| Blue Apron | https://mobbin.com/screens/d1a35bd9-27c7-4dde-b80f-c96699e5a286?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Tracker inside the upcoming order card | One `Card` per open order with its tracker |
| On | https://mobbin.com/screens/13af3b08-cbfb-4fc2-bc0d-ab7e6954a7b5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One line of explanation under the current step | `description` only on the current stop |
| ZARA | https://mobbin.com/screens/d1df2138-5ed6-4503-a009-0471cc8bc2b9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Steps, then the shipment facts | `Shipments` after the tracker |

## Changed from the reference

Walmart's bar is horizontal; ATELIER uses the kit `Timeline` vertically (DECISIONS.md, ui-web-purchase). Refused: the referral card under Blue Apron's tracker.

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Amazon | https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d | Recommendations around delivery status |

## Re-check after build

`track--signed-in--1440--light.png`: three open orders, each with its tracker; delivered order 5 is absent as intended.
