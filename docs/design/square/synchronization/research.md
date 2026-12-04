# Square sync screen: research

## Who uses it

A store operator (role `ops` or `admin`) at an ATELIER showroom. Something looks wrong: a sale on the Square register did not reduce online stock, a refund shows twice, or a customer says their POS order is missing. They open Medusa Admin to find out whether Square and Medusa disagree, why, and whether one button fixes it. They are not developers. They know products, SKUs, locations and orders; they do not know what an inbox row or a webhook is.

What they need, in order:

1. Is the connection healthy right now? (connected, receiving Square events, able to send to Square)
2. What is stuck? Failed events from Square, failed updates to Square, conflicts that need a decision, orders whose money does not balance.
3. Can I fix it from here? Replay an event, retry an update, mark a conflict resolved, process the queue now.
4. Did the fix work? A clear result message and refreshed numbers.

No interviews were run for this screen. The user model above comes from the owner spec (Admin > Commerce > Synchronization), the merchant guide's split of Medusa vs Payload duties, and the earlier Settings > Square sync page this screen replaces. Usability testing with one ops user on the Sandbox merchant is the first follow-up.

## Shipped references (Mobbin)

| App | Screen | What we take |
|---|---|---|
| Stripe Workbench | [Health overview](https://mobbin.com/screens/ce2f0b29-60dd-4d06-b49e-b6583c6dbee2), [integration health](https://mobbin.com/screens/a14144e6-2127-44f1-b498-50124a1e114c), [events list](https://mobbin.com/screens/08b2d2f2-c1ca-44b5-a2e3-4ff355bb0e79) | A tab row (Overview, Webhooks, Events, Logs) over one surface; each health card says "No alerts" in words when empty, and shows the timestamp of the last refresh. We copy the tab-per-concern structure and the worded empty states. |
| Shopify admin | [Store activity log](https://mobbin.com/screens/919ba88c-b098-432a-87b5-1ecad3564049) | Audit as a plain sentence per row ("You published a page") with time under it, newest first, "Load more" paging. Our audit table uses Who / What / Affects / When in the same reading order. |
| Klaviyo | [Activity log](https://mobbin.com/screens/1f44450b-8a6f-4d19-83e8-24addf2ca0e8) | User, action and time columns, "Last synced: now" with a refresh control. Confirms the column set and that a refresh action belongs next to the data, not in a menu. |
| Retool | [Agent logs table](https://mobbin.com/screens/dbde3d98-e950-4f94-af3c-f022683d8aac) | Status as a word with an icon ("Completed") rather than colour alone, timestamp first. Our status chips always carry a word. |
| Monarch | [Retail sync empty state](https://mobbin.com/screens/51b0152d-f5ea-4022-b351-197a05ab297b) | Empty sync state says what the sync does and the one step to start it. Our "No Square merchant connected" follows that shape. |
| Gumloop | [Activity with success/error chart](https://mobbin.com/screens/56b76a1c-1083-4220-a4a1-2c340e80fe23) | A banner above the table explains a data limit ("Showing activity from ... because your plan limits history"). We use the same move for "Shows the 500 most recent imported orders." |
| Square Dashboard | [Home](https://mobbin.com/screens/e4e90484-6276-486d-ae53-f5584f440bd1), [Locations](https://mobbin.com/screens/08c89fa2-5d67-4a1a-9c34-eb30557a1e19), [Sales](https://mobbin.com/screens/d8598065-f6d7-4c60-89c9-bcec9b1f3c51) | Square names a location by its own label and ids; operators recognise Square location ids from the Square Dashboard, so we show them verbatim in monospace. |
| Shopify POS | [Locations](https://mobbin.com/screens/0840b7b3-453d-40af-bd6c-40d64db49952) | One row per location with what it does for stock. Our Inventory table states the stock owner per location in words. |

Toast POS is not in Mobbin's index (searched while building the POS lane); not cited.

## Findings that shaped the design

- Every reference leads with state in words ("No alerts", "Completed"). The screen opens with one sentence: "2 events failed and 1 conflict needs a decision." or "Nothing needs attention."
- Health tools separate "what came in" from "what went out". Failed jobs show Square-to-Medusa events and Medusa-to-Square updates as two tables with their own action (Replay, Retry).
- Fix actions sit on the row they fix, with the row named in the button's accessible name.
- Lists with a cap say so above the table instead of silently truncating.
