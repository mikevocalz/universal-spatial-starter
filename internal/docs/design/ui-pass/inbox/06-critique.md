# /inbox, /inbox/[id]: critique

Round record for this screen group (UI pass W3, lane ui-web-account). Severity: major blocks the jury gate, minor does not.

## Findings

| # | Severity | Finding | Owner and status |
|---|---|---|---|
| I1 | major | Advisor read as "Local design advisor", a placeholder | fixed round 2: the seeded advisor is a named person on the local database |
| I2 | minor | "Connected" socket status in the thread header | fixed round 2 |
| I3 | major | Booked-call system line is in UTC beside local times | open: written server side (`packages/payload/src/inbox/consultations.ts`) |
| I4 | major | Quote amounts use a local `formatMoney` | DEFER to the commerce owner (DECISIONS): unit conversion, not a style change |
| I5 | minor | Accept and Send were both solid while a quote waits | fixed: Send steps down to outline |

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
