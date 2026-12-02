# Bag: Mobbin references

Route `/bag`, screen `packages/app/screens/roots/BagScreen.tsx`. Source sheet: `docs/design/mobbin/bag.md` (Mobbin MCP `search_screens`, iOS, 2026-11-28; links re-probed 2026-12-02). Structure only: no visuals or copy taken.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| IKEA | https://mobbin.com/screens/eddd8975-71d9-4f4a-b4b4-7db666cd3b48?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Options written out per line (material), quantity control, line price, one checkout button | `BagLine`: title, "Material: <variant>", `QuantityStepper`, line `Amount`; one `ActionLink` |
| lululemon | https://mobbin.com/screens/c9b6f4be-a180-4386-9a83-3fc58cd8ed79?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Summary with subtotal, shipping and "tax calculated at checkout" as sentences, not zeros | `BagSummary`: `deliveryValue` and `taxValue` notes in place of amounts |
| Crate & Barrel | https://mobbin.com/screens/9ea5d2e7-a70c-4878-8518-d4790c825c43?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Delivery priced from a ZIP code | "Priced at checkout from your ZIP code" in the summary; the per-line arrival window is not built (no per-line delivery data in the cart) |
| Uber Eats (checkout sheet) | https://mobbin.com/screens/12575712-adec-4c9b-b208-58e290e44e56 | Total card on the right with a full-width dark primary | `SummaryAside`: kit `Card` beside the lines from 1024 px, `ActionLink fullWidth` |

## Refused

| App | Link | Pattern refused | Why |
|---|---|---|---|
| Target | https://mobbin.com/screens/b99cedf4-6e37-4971-8a68-6c52d9e3e24f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Savings upsell and promo field above the summary | ATELIER runs no gift-card promotions; the promotion code lives in checkout |
| SSENSE | https://mobbin.com/screens/8a72f96d-5e6c-4c8f-bd72-0a92b6eaf423?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Countdown discount banner, recently viewed rails | Pressure copy in the bag |
| lululemon | (same link as above) | The per-line options sheet | Deferred: edit and remove already sit on the line (DECISIONS.md, ui-web-purchase, "bag sheet" row) |

Also refused from the sheet: free-shipping progress bars (Crate & Barrel, Etsy).

## Re-check after build

The AFTER captures `bag--signed-in--{390,768,1440}--{light,dark}.png` keep the adopted structure: lines on hairlines, the summary card, one solid button. No refused pattern is present.
