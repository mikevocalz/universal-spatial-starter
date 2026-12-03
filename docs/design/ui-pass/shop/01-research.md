# Shop: research

Method: `design:user-research` skill (loaded). No sessions were run in this lane; scenarios are assumptions taken from `docs/design/BRIEF.md` and `TASTE.md` (DENSITY 3, photographs lead), each with a signal that would disprove it.

## Scenarios

| Who | Task | Needs to see before committing to a tap |
|---|---|---|
| Shopper furnishing a living room | Compare sofas | Several photographs side by side at the same proportions, name and starting price under each |
| Shopper who knows the category | Narrow to one category | A category control one tap away, and that it applied (pressed chip, list replaced) |
| Shopper with a budget | Rule pieces out | `From` price on every card without opening it |
| Shopper on a phone, slow network | Get to a product | Something saying the list is loading, then one column of large photos |
| Shopper who filtered to nothing | Recover | Why the list is empty and one action that brings the catalog back |

## Assumptions

1. Three sort orders (Newest, Name A–Z, Name Z–A) cover browsing; price sort is not needed while the catalog is about 50 pieces.
2. Category chips are enough filtering; material and price filters can wait.
3. Paging with "Show more furniture" beats infinite scroll for keyboard users and for returning to a position.
4. A text line ("Loading furniture") is enough feedback during the first load; a photo skeleton would not change behaviour.
5. With no solid button, shoppers still understand each card is the way forward.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Search or support requests asking for price order; sort changes concentrated on one option |
| 2 | Shoppers opening five or more products in one category to compare cloth (material filter needed) |
| 3 | Keyboard test: losing place after "Show more"; analytics showing few second-page loads |
| 4 | Layout shift or early exits recorded during the first load on 3G throttling |
| 5 | Usability test where participants look for a "Shop" or "View" button on cards |
