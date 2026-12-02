# Showroom: research

Method: `design:user-research` skill (loaded). No sessions run; assumptions with disproving signals.

## Scenarios

| Who | Task | Needs to see before committing to a tap |
|---|---|---|
| Shopper who wants to see pieces together | Pick a room to tour | A large photograph of each room, its name, one line on what it is, and how many pieces it holds |
| Shopper who reads "showroom" as a physical store | Find an address | That these are rooms to tour on screen or in a headset (`showroomCopy.intro`, empty body) |
| Shopper arriving before any room is published | Not hit a dead end | That rooms are coming and one live route (Browse the shop) |
| Shopper with one room published (web) | See it | The single room featured large (`featured` layout) rather than a lone half-width card |

## Assumptions

1. "Showroom" with the intro line is understood as virtual rooms; people do not expect addresses.
2. A piece count is the most useful fact on a room card (more than style tags or a price range).
3. The whole card as one link, with "Open room tour" as visible text, is clear enough without a button.
4. Showing a featured layout only on web when exactly one room exists is the right threshold.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Support questions asking for showroom addresses or opening hours; search queries for a city on `/search` |
| 2 | Usability: participants choosing rooms by photo alone and ignoring the count |
| 3 | Usability: participants looking for a button on the card before tapping it |
| 4 | Lower tour opens per view with one room than with two |
