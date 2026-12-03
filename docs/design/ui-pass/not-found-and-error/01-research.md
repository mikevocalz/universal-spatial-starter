# Not found and error: research

Method: `design:user-research` skill (loaded). No sessions run; assumptions with disproving signals.

## Scenarios

| Who | How they got here | Needs to see before choosing |
|---|---|---|
| Shopper with an old product link | A piece was renamed or retired | That the page is gone (not that the site is down), a likely reason, and the shop |
| Shopper who mistyped an address | Typing | The storefront chrome (so they know they are still on ATELIER) and a search |
| Shopper on a link from a newsletter | Campaign page removed | One action to the shop and one to search, with no sales push |
| Shopper whose route threw | Any page | That something failed on this screen, without technical detail or personal data, and a retry |
| Shopper offline when a route throws | Lost connection | A retry that does not depend on the network to render the message |

## Assumptions

1. Answering a real 404 with the shell beats the old redirect to Home, which hid broken links from shoppers and from analytics.
2. "Back to the shop" is the right primary way out; search is second.
3. Merchants will want to edit the 404 words in Payload; the bundled deck is enough as a fallback.
4. One retry button is enough on the error page; a "go home" link is not needed.

## What would disprove them

| # | Signal |
|---|---|
| 1 | 404 views followed by an exit with no click, at a higher rate than the old redirect's Home bounce |
| 2 | More 404 clicks on Search than on Back to the shop |
| 3 | The Payload `not-found` page never edited after launch |
| 4 | Repeated retries in one session on the error page (retry does not help, a way elsewhere is needed) |
