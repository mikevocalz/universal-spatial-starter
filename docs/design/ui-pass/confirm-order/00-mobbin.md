# Order confirmation: Mobbin references

Route `/checkout/confirm-order`, screen `packages/app/screens/commerce/ConfirmationScreen.tsx`. Sources: `docs/design/mobbin/checkout.md` and `orders-account.md`. Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| On | https://mobbin.com/screens/5e9fc345-476d-49af-992e-d7cdc67f2c8d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Confirmation above one order card stacking every fact in a fixed order; help outside the card | One `PanelBlock`: number and email, items, money; the two exits sit outside the card |
| Uber Eats | https://mobbin.com/screens/12575712-adec-4c9b-b208-58e290e44e56 | Rounded cards, one dark primary | Kit `Card`, one solid `ActionLink` "See your orders" |
| Apple | https://mobbin.com/screens/34913073-39e7-408f-9f1b-827dee14ce47 | Hairlines between groups | Items, charges and total split by `border` hairlines |
| IKEA | https://mobbin.com/screens/e78abf97-7579-475e-a319-2c6f37f1f217?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Delivery as its own line, then a rule, then total | Delivery and tax rows above the strong total |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Amazon | https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d | Recommendations under a receipt |
| DoorDash | https://mobbin.com/screens/56466f27-f7de-497c-8ae9-0fe1e38e9106?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Gift-card rail and credits banner under the receipt |
| Blue Apron | https://mobbin.com/screens/75442411-faf3-4843-bded-f06051c5a100?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Survey and a subscribe-and-save card under the total |

## Not adopted

On's estimated delivery date as the last fact: the confirmation reads Medusa's order, which has no delivery estimate field today.

## Re-check after build

The populated capture `confirm-order-populated--1440--light.png` keeps one card and one solid action; no refused pattern appears.
