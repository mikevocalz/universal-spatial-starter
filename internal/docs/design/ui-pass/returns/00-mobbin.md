# Returns and exchanges: Mobbin references

Route `/returns`, `OrdersScreen mode="returns"` → `ReturnLines`. Source: `docs/design/mobbin/returns.md`. Structure only.

## Adopted

| App | Link | Pattern taken | Where it lands |
|---|---|---|---|
| Meetup | https://mobbin.com/screens/e9d73c45-95e4-4410-8836-2000e9c0383e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Question title over full-width single-choice rows, a way back next to continue | Kit `OptionPicker layout="list"` with the reasons, then "Request the return" and "Keep the piece" side by side |
| H&M | https://mobbin.com/flows/e8afdb60-573e-49ee-954e-ca9aacc9879c?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The reason can be skipped; the outcome shows on the order | Label says "(optional)"; submit works with no reason; "Return requested…" notice and the Returns rows appear in the card |
| IKEA | https://mobbin.com/screens/ce4501d6-4196-48ea-a97d-b97121edfa04?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Choose the piece first, quantity per item | "Return this piece" per line opens the reason panel for that line; quantity is every returnable piece of the line |
| ZARA | https://mobbin.com/screens/29d5f6ba-c5ba-4478-b855-6a6d6e7378f7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Returns as an account section with a one-line empty state | `StateBlock` "Nothing to return" |
| On | https://mobbin.com/screens/13af3b08-cbfb-4fc2-bc0d-ab7e6954a7b5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Return status reuses the order's shape | Order card with `AfterSales` rows |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| H&M | https://mobbin.com/screens/8ff8e411-fd1d-4972-89a8-74d2f25c2acb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Discount-code reasons; reasons here are Medusa's list, kept by staff |
| GetYourGuide | https://mobbin.com/screens/51ac6b96-8cfb-42f1-a457-f31f4b98f027?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Ten reasons over a cross-sell rail |
| ZARA | https://mobbin.com/screens/c5fe376e-8f44-4665-94bc-125f6f520def?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Complete your look" rail on a returns page |
| Swiggy | https://mobbin.com/screens/99a107b3-e8bf-4a9d-897a-9e5a40a57cd7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A secondary action styled as primary |

## Not adopted

IKEA's per-item quantity stepper and condition select; DoorDash's three-step explainer in the empty state (needs a collection-booking step the store does not offer).
