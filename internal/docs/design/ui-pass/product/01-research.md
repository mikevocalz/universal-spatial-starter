# Product: research

Method: `design:user-research` skill (loaded). No sessions run; assumptions from `docs/design/BRIEF.md` ("choosing the cloth feels like being handed the sample book") and `TASTE.md`, each with a disproving signal.

## Scenarios

| Who | Task | Needs to see before committing to "Add to bag" |
|---|---|---|
| Shopper deciding on a $3,000 sofa | Check the piece fits the room | Dimensions in the units the catalog uses, at least two photographs (packshot and room), a full-screen look |
| Shopper choosing a cloth | Pick a material | The material named, a sample of it on the photo, and that the photo does not change (swatch note) |
| Shopper outside the delivery cities | Judge delivery | The delivery line before adding: two-person delivery in four metros, parcel or freight elsewhere |
| Shopper on a slow connection | Add to bag | The button busy state, then "Added to your bag" and a way to the bag, or a plain failure |
| Signed-out shopper | Save for later | That saving needs sign-in, as a link, not a dead button |

## Assumptions

1. Photography that does not change with the cloth is acceptable if the swatch chip and note say so.
2. A full-screen `Lightbox` at the photo's own proportions is the zoom shoppers need; pinch-zoom inside it is not.
3. Visible rows, one per material with its swatch (kit `OptionPicker`), beat a select: the choice is the purchase decision. Round 1 assumed a select was enough; the critic round disproved it and round 2 switched to rows.
4. One solid action (Add to bag) with save as an underlined toggle gives the right weight to each.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Returns or support messages citing "the colour was not what the photo showed" |
| 2 | Lightbox sessions with repeated open and close, or usability participants trying to pinch inside it |
| 3 | Usability: participants not finding the material choice, or opening the select and closing it without choosing |
| 4 | Saves per product view far below adds, with participants not recognising the save link as an action |
