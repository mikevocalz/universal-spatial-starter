# Search: research

Method: `design:user-research` skill (loaded). No sessions were run; scenarios are assumptions, each paired with a signal that would disprove it.

## Scenarios

| Who | Arrives from | Needs to see before committing |
|---|---|---|
| Shopper who remembers a name ("Arc") | Header search icon | A field ready to type in and results that match the name |
| Shopper who remembers a material ("walnut") | The 404's "Search furniture" | Results that include pieces in that material, or a reason why not |
| Shopper with a typo | Any | That nothing matched, the query still in the field to fix, one way back to everything |
| Shopper on a failed connection | Any | That the list did not load and a retry, without losing the query |

## Assumptions

1. Medusa's `products.list({ query })` matches enough of what shoppers type (names, and material names through product content) that a no-results page is rare.
2. Keeping the query in the field is a better fix path than suggested terms, at the current catalog size.
3. Shoppers do not need the query in the URL (`/search?q=`) to share or reload a search.
4. Using the same screen as Shop, with a different H1, does not confuse people who arrive on `/search`.

## What would disprove them

| # | Signal |
|---|---|
| 1 | More than one in five submitted queries return zero products; zero-result queries that are material names (the notFound copy promises "by name or material") |
| 2 | Shoppers clearing the field and leaving instead of editing it |
| 3 | Support or analytics showing reloads on `/search` that drop the query |
| 4 | Usability test: participants on `/search` do not see the field as the main control because the page also shows the whole catalog before a query |
