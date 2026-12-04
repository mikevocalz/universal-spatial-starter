# Checkout: Mobbin references

Route `/checkout`, screen `packages/app/screens/commerce/CheckoutScreen.tsx`. Source sheet: `docs/design/mobbin/checkout.md` (the spec's 2026-12-02 web links plus iOS rows). Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| Apple | https://mobbin.com/screens/34913073-39e7-408f-9f1b-827dee14ce47 | Sections split by hairlines, a Change link per finished section, a lot of white | Each finished step shows its answer and a `ChangeLink` "Change"; summary rows split by `border` hairlines |
| Uber Eats | https://mobbin.com/screens/12575712-adec-4c9b-b208-58e290e44e56 | Two columns of rounded cards, full-width dark primary, total card on the right | Every step is a `PanelBlock` (kit `Card`); "Continue to delivery" is `fullWidth`; `SummaryAside` on the right |
| HubSpot | https://mobbin.com/screens/3edc8bb7-d454-48b3-b364-2d1098a191a8 | Summary column that stays beside the form | `SummaryAside` `lg:sticky lg:top-6` |
| ZARA | https://mobbin.com/screens/3ce5c2d6-0f60-4dd1-9a1a-a2342ad5983b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Phone order: items, where, how you pay, totals | On phones the summary card stacks above the steps; the collapsible disclosure is not built (DECISIONS.md, "Checkout summary on phones") |
| IKEA | https://mobbin.com/screens/e78abf97-7579-475e-a319-2c6f37f1f217?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Delivery service as its own line group | Delivery is its own step and its own summary row |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Amazon | https://mobbin.com/screens/77d5799f-c8ac-4df9-b91e-105018fbfc87 | Dense legal copy inside the flow |
| Shop | https://mobbin.com/screens/5e293adb-39fd-4547-be91-432b8bd15b09?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cross-sell carousel and a savings row above Pay |
| Grab | https://mobbin.com/screens/a7367370-fd62-455a-b945-4aebffaef022?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Upsell and promo between total and confirm |
| Starbucks | https://mobbin.com/screens/1d48cfd9-9893-4d01-b43f-816cd192e596?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A "You may also like" rail inside review |

The promotion code is a step card of its own below delivery, never between the total and the pay action.

## Not adopted yet

Etsy's per-item delivery note (stairs, access) needs a Medusa cart field the store does not write today; recorded as an open question in 01-research.md.
