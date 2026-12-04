# Showroom: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Copy deck** `packages/app/copy/showroom.ts` (`showroomCopy`; W5 moves it to the `showroom` Payload global).
- **Payload** (`showroom` rooms): room title, summary, hero photo and alt text, piece list.
- `contentCopy` for the load-failed state.

## Strings on screen

| Element | Key | Text |
|---|---|---|
| H1 and document title | `showroomCopy.title` | Showroom |
| Intro | `intro` | Tour rooms styled with the collection, then explore the pieces that bring each room together. |
| Card link label | `roomLink(title)` | Open <room title> |
| Card count | `pieceCount(n)` | 1 piece / <n> pieces |
| Card action text | `openTour` | Open room tour |
| Empty heading | `emptyHeading` | No rooms on show yet |
| Empty body | `emptyBody` | Showroom rooms set the collection at full size, to walk through on screen or in a headset. |
| Empty action | `emptyAction` | Browse the shop |
| Load failed | `contentCopy.loadFailedHeading` / `loadFailedBody` / `retry` | The shop did not load / Check your connection and try again. Your bag is kept on this device. / Try again |
| Room title, summary, alt | Payload | per room |

## Changed in W3

No string changed on this screen.

## Voice check

Passes: sentence case, no exclamation marks, no banned words.

Findings:
- `intro` uses "explore" and "bring each room together", which say little; "Tour rooms set with the collection, then open any piece in them." is plainer and concrete.
- `roomLink(title)` ("Open <title>") replaces the card's visible text for screen readers, so "Open room tour", the summary and the count are not in the link name.
- Load-failed text says "The shop did not load" on the Showroom; `contentCopy` is shared across screens and names the wrong place here.
- The code comment on `ShowroomRoomScreen` says "One curated room"; not user-facing, so not a copy finding, but the banned word sits one file away.
