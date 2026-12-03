# Spaces: copy

String source: `packages/app/copy/spaces.ts` (`spacesCopy`); no string changed. The empty state now shows `emptyHeading` as its title and `emptyBody` under it, and the section heading is always `listHeading`.

| Where | Key | String |
|---|---|---|
| Web h1 | `webTitle` | Spaces (round 2; was "Studio", a third name for the area; "Your rooms" was tried and doubled the list heading) |
| Section | `listHeading` | Your rooms |
| Empty | `emptyHeading`, `emptyBody` | No rooms yet / A space is a room you are furnishing… |
| Start | `newRoom`, `newRoomHint` | Start a room / Enter the room’s width, depth and ceiling height. A tape measure is enough. |
| Measure | `measureRoom`, `measureRoomHint` | Measure with the camera / Tap the corners of the floor in AR… |
| Signed out | `signedOutHeading`, `signedOutBody`, `signIn` | Sign in to keep your rooms / Rooms are saved to your account… / Sign in |
| Loading | `loading` | Loading your rooms |
| Failed | `loadFailedHeading`, `loadFailedBody`, `retry` | Your rooms did not load / Check your connection and try again. Nothing you saved is lost. / Try again |
| Limit | `limitHeading`, `limitBody`, `limitAction` | Your free room is in use / A free account keeps one room… / See Studio+ |
| Editor | `sizeHeading`, `planHeading`, `piecesHeading`, `addPiece`, nudge labels, `save`, `addRoomToBag`, `deleteRoom` | see the copy module |

## Round 2 changes

| Key | Before | After |
|---|---|---|
| `webTitle` | Studio | Spaces |
| `position` | Centre 4′ 3″ from the left wall and 1′ 4″ from the back wall, turned 0° | 4′ 3″ from the left wall, 1′ 4″ from the back wall (the turn shows only when it is not 0°) |
| `planHint` | Tap a piece to select it and drag it to move it. A red outline means two pieces overlap. | Select a piece and drag it to move it. A red outline means two pieces overlap. (reads right with a mouse) |
| `addRoomToBag` | Add this room to bag | Add 1 piece to bag / Add 3 pieces to bag (a count function) |
