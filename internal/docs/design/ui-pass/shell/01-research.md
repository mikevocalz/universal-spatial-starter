# Shell: research

Method: `design:user-research` skill (loaded). No sessions run; assumptions with disproving signals.

## Scenarios

| Who | Task | Needs from the chrome |
|---|---|---|
| Shopper on a phone | Move between Home, Shop, Showroom | A menu button they can reach, a drawer that traps focus and closes on Escape or scrim |
| Shopper with items in the bag | Check the bag from any page | The bag icon with its count, and a link label that reads the count |
| Keyboard user | Skip the header | A skip link as the first stop that lands in `main` |
| Shopper who chose dark mode | Not see a flash of light theme | `data-theme` set from the `app-theme` cookie before first paint |
| Shopper on desktop | Know where they are | The current section marked in the primary nav |

## Assumptions

1. Wishlist and account icons can hide below `md` (`hidden md:flex`) because the drawer lists them.
2. Underline in the accent colour is a clear enough current-page marker on the primary nav.
3. The footer strapline and "Back to top" are worth their space on long pages.
4. A classic inline script in `<head>` runs early enough on every supported browser to prevent a theme flash.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Phone users opening the drawer only to reach the wishlist, at a high rate |
| 2 | Usability: participants unable to say which section they are in on desktop |
| 3 | "Back to top" with near-zero clicks |
| 4 | Captures showing a light frame before dark on a cold load with the cookie set |
