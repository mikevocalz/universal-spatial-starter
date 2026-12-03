# Immersive: research

Method: `design:user-research` skill (loaded). No sessions run. This is a lab screen; scenarios describe the people who reach it.

## Scenarios

| Who | Task | Needs to see before committing |
|---|---|---|
| Developer evaluating the starter | See the spatial stack run | That the stage is ready, which renderer drew it (Skia WebGPU or the view fallback), and one button to open the lab |
| Visitor with a Meta Horizon headset | Enter immersive mode | One action that enters (`enterImmersive`), and a way back |
| Visitor on a browser without WebGPU | Not see a broken canvas | The view-drawn fallback, labelled the same way |
| Shopper who lands here by link | Get back to the store | The shell's navigation (the lab sits inside the storefront shell) |

## Assumptions

1. The lab belongs in the storefront shell rather than behind the `labs` flag.
2. "Open Orbit Lab" is understood without explaining what the orbit is.
3. Hard-coded lab copy is acceptable because the screen is a developer showcase.

## What would disprove them

| # | Signal |
|---|---|
| 1 | Shoppers reaching `/immersive` from search or nav and leaving at once |
| 2 | Developers asking what the stage does before pressing the button |
| 3 | A decision to ship `/immersive` as part of the shopper path (then its strings must move to a copy deck) |
