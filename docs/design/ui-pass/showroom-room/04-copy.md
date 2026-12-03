# Showroom room: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Copy deck** `packages/app/copy/showroom.ts` (`showroomCopy`).
- **Payload** (`showroom` room): title, summary, hero and alt, tour stops (heading, body, image), pieces (title, collection, handle, model).
- `contentCopy` for loading, failed and the 3D model label.

## Strings on screen

| Element | Key | Text |
|---|---|---|
| Studio+ badge | `premiumBadge` | Studio+ presentation |
| Studio+ note | `premiumNote` | Every piece in this room is in the shop for everyone. Stepping into the room in 3D is part of Studio+. |
| In 3D / opening | `inThreeD` / `opening` | In 3D / Opening the room |
| Headset note | `headsetNote` | On a headset, each piece stands at full size in front of you. Look at it from any side. |
| Locked | `premiumLocked` / `checking` | Step into this room with Studio+ / Checking your membership |
| Open failures | `openFailed.signed-out` / `entitlement` / `not-found` / `offline` / `server` | Sign in to step into this room. / This presentation is part of Studio+. / This room is not on show any more. / You are offline. Try again when you are connected. / The room did not open. Try again. |
| Tour | `tourHeading` / `tourStop(n, total)` | Room tour / Stop <n> of <total> |
| Pieces | `piecesHeading` | In this room |
| Piece links | `viewProduct` / `configure` | View the piece / Choose materials |
| 3D label | `contentCopy.modelLabel(title)` | 3D model of the <title>, turning slowly |
| Missing | `missingHeading` / `missingBody` / `backToShowroom` | This room is not on show / It may have closed. The other rooms are in the Showroom. / Back to the Showroom |
| Document title | `showroomCopy.title` | Showroom |

## Changed in W3

No string changed.

## Voice check

Passes: sentence case, no exclamation marks, no banned words; every failure says what to do.

Findings:
- `configure` here is "Choose materials"; the product page's model link is `contentCopy.configure` "Choose materials in 3D". Same destination, two labels.
- The document title is "Showroom" for every room; the room title would identify the tab.
- `modelUnavailable` uses a curly apostrophe ("piece’s"), consistent with the rest of the deck.
