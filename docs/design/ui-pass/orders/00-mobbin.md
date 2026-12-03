# My orders: Mobbin references

Route `/orders`, `OrdersScreen mode="orders"` (`packages/app/screens/commerce/OrdersScreen.tsx`). Source: `docs/design/mobbin/orders-account.md`. Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| Hims | https://mobbin.com/screens/aca01dde-d55c-451a-a700-ae5641790d70 | One rounded card per order with a status band | `OrderCard`: kit `Card`, `StatusLine` (StatusDot + label) at the top |
| Shop | https://mobbin.com/screens/cb7cde8c-409c-4c74-859d-02a7e4d07455?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Status sentence, item and thumbnail per card | Status label, number, placed date, total, item lines with 4:5 packshots |
| DoorDash | https://mobbin.com/screens/cc977692-11b5-4b10-9073-c25d1869ed20?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A per-order action under the row | "View details for order <n>" text link at the card foot |
| ASOS | https://mobbin.com/screens/cdcdd6d0-d33e-4838-8266-d1ee99008faf?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Orders and returns as first-class account destinations | Footer and account links reach `/orders`, `/track`, `/returns` (existing nav, unchanged) |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Amazon | https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d | Recommendations under orders |
| DoorDash | https://mobbin.com/screens/56466f27-f7de-497c-8ae9-0fe1e38e9106?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Gift-card and credits banners |

## Deferred

Faire's status and date filters (https://mobbin.com/screens/ab5baf37-7bdc-4fd0-a998-c1681fff4b5c) and Blue Apron's upcoming/past split: a buyer holds a handful of orders at furniture prices; `/track` already lists the open ones. Revisit when an account holds more than about ten orders.

## Re-check after build

`orders--signed-in--1440--light.png`: one card per order, status first, no banner or rail. Matches the adopted rows.
