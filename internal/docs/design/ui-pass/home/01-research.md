# Home: research

Method: `design:user-research` skill (loaded). No sessions were run in this lane. The scenarios come from `docs/design/BRIEF.md` and `TASTE.md` (shopper on one hand, a $3,000 decision) and are stated as assumptions to test, Erika Hall style: each has what would prove it wrong.

## Scenarios

| Who | Arrives from | Needs to see before committing to a tap |
|---|---|---|
| First visit, browsing for a sofa | Search ad or a friend's link | One room photograph that shows the quality, what the store makes (sofas, tables, lamps in named materials), and one way in |
| Shopper who already has a cloth in mind | Instagram post of a bouclé piece | The material named and pictured, and the pieces that come in it, before any product page |
| Returning shopper | Bookmark | Prices on the featured cards and the shop link, without scrolling past an intro again |
| Shopper on a slow or failed connection | Any | That the page failed, that the bag is safe, and one retry |

## Assumptions

1. The hero action ("Explore the Arc Modular Sofa") is the right single CTA; a shop-wide action would get fewer, worse-qualified taps.
2. Shoppers understand the swatch row as a filter on the cards below it, helped by the heading change to "Pieces in <material>" and the scroll to `atelier-featured-heading`.
3. `From $` prices on Home cards reduce product-page bounces for people outside the budget.
4. The divider motif before the service block reads as a change of subject, not as decoration to skip.
5. A Payload outage is rare enough that the plain `LoadFailed` state, with no cached copy, is acceptable.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Analytics: more Home exits to `/shop` through the outline "Shop furniture" link than to the hero product |
| 2 | Five-person usability test: two or more participants tap a swatch expecting a product page or a fabric sample order |
| 3 | No difference in product-page bounce between visitors who saw a price on Home and those who did not |
| 4 | Scroll maps showing the service block read less after the divider was added |
| 5 | `LoadFailed` impressions above 1% of Home views in a week |
