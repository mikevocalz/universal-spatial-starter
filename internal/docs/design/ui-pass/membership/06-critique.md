# /account/membership, /account/membership/plans: critique

Round record for this screen group (UI pass W3, lane ui-web-account). Severity: major blocks the jury gate, minor does not.

## Findings

| # | Severity | Finding | Owner and status |
|---|---|---|---|
| M1 | major | Membership with billing off was a dead end | fixed round 2: outline "See Studio+" link to the plans |
| M2 | minor | Plans list says "Premium …" and "Advanced …" | open: `packages/billing/src/plans.ts`, billing owner |
| M3 | minor | Critic asked for a photo instead of the Studio+ motif | declined: the spec places the `studio-plus` motif on the card; critic accepted |
| M4 | minor | At 1440 the plan card leaves the right half empty | open: 02-handoff keeps the measure column; revisit with the plans layout |

## How this was run

One critic agent (general-purpose, briefed from `~/.claude/skills/atelier-designer-pro/references/critique.md`) reviewed every route of this lane across rounds, from the AFTER captures at full resolution (`/Volumes/QNX/work/atelier-ui-w3acct-visual-full/`, committed downscaled under `docs/evidence/ui-pass/visual/after/ui-web-account/`). It saw the captures and the spec, not the lane's reasoning. Design:* critique skill not loaded; NN/g heuristics and the atelier 15 lines used instead. Browser renders only, never device evidence.

## Lane-wide result

| Round | Design | Usability | Creativity | Content | Gate |
|---|---|---|---|---|---|
| 1 | 4 | 5 | 3 | 6 | not passed |
| 2 | 4 | 5 | 3 | 6 | not passed |
| 3 | 4 | 5 | 3 | 6 | not passed |

The jury gate (all four at 8 or above, all 15 lines PASS) is **not passed**. The 15 lines after round 2: PASS 4 (anatomy, unaffected), 8 (photography, with the motif decline accepted), 9 (swatches, none here); FAIL 1 (feeling: no material on these screens), 2 (paper ground plus mono eyebrows and the four-column footer), 3 (no piece or room in a first viewport), 5 (`inbox/parts.tsx` `formatMoney` is a second money formatter), 7 (labs royal in the light scheme; floor plan inverted in dark), 11 (labs strings in JSX), 12 (no loading, error or offline captures); NOT VERIFIED 6, 10, 13, 14, 15. Round 3 changed no line's status: its time-format, Cancel, divider and spaces copy fixes landed, and the server-written "3:00 PM UTC" booking line still contradicts them in the thread. Stopped at three rounds (the critique budget is two to four).

The design score is held down by things this lane cannot change in a UI pass without new data reads or other lanes' files: no image of the shopper's own piece on account, spaces or the thread; the floor-plan renderer; the server-written booking line in UTC; the plan feature list in `packages/billing`. Each is recorded in DECISIONS.md with its owner.


## Mobbin re-check

The structure references in `00-mobbin.md` still hold after the changes; no adopted pattern was dropped. Full critic transcripts are summarised in `docs/evidence/ui-pass/REVIEW.md`, section ui-web-account.
