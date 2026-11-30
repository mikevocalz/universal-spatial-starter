# W7 review

Two subagent passes read the branch (`git diff origin/main...HEAD`) on 2026-11-29: `ecc:security-reviewer` and `ecc:react-reviewer`. Both read code only and ran nothing. Every fix below was checked with `pnpm typecheck` and `pnpm lint`; none has a test (HANDOFF-TESTS.md).

## Security (`ecc:security-reviewer`): no critical or high findings

| # | Severity | Finding | Outcome |
| --- | --- | --- | --- |
| M1 | MEDIUM | `checkRoom` read `data.owner` on update, so once #64 wires in `holdsEntitlement` a Free customer could PATCH `owner` to a Studio+ account's id and get the 15° step | Fixed: `roomOwner()` takes the stored owner on update and the caller on a non-admin create; the body's `owner` counts only for admins (`RoomProjects.ts`) |
| M2 | MEDIUM | A designer reading shared rooms could filter on `where[owner.email][like]=…` to learn owners' emails | Fixed: `owner` has field read access for admins and the room's owner only. Payload validates the request's `where` against field access (`payload/dist/collections/operations/find.js:92`, `validateQueryPaths`), so the path is refused. Integration test I2 in HANDOFF-TESTS.md covers it, NOT VERIFIED |
| L1 | LOW | Placements could reference unpublished products or a material the product does not offer | Fixed: `catalogProblems()` checks every placement against published products and their materials |
| L2 | LOW | A PATCH that changed only the size did not re-check the stored pieces | Fixed: the stored placements are checked against the new size |
| L3 | LOW | Every designer and sales rep reads every shared room | Kept on purpose: "share with a designer" hands the room to the design team (DECISIONS.md D1). Per-person sharing waits for W8's conversations |
| L4 | LOW | Room ids from the route were not shape-checked before the fetch | Fixed: anything but `new` or a serial id shows "This room is not here" without a request |
| L5 | LOW | Designers can publish showroom rooms | Kept on purpose (DECISIONS.md D7) |
| L6 | LOW | Cookie-authenticated PATCH and DELETE rely on Better Auth's SameSite cookie | Not changed; the same transport serves every signed-in Payload call. Cookie flags NOT VERIFIED here |
| — | note | `room_projects.owner_id` is `NOT NULL` with `ON DELETE set null`, so deleting a user with rooms fails at the database | Not changed: Payload generates this for every required relationship, `bags.customer_id` included. Account deletion has to remove the user's rooms first; recorded for the account-deletion work |

## React (`ecc:react-reviewer`): five high findings, all fixed

| # | Severity | Finding | Outcome |
| --- | --- | --- | --- |
| H1 | HIGH | The first save of a new room replaced the route, which remounted the editor and reloaded the room, dropping edits made during the save | Fixed: the saving editor is handed to `/spaces/<id>` (`handedOver`) and reused without a fetch |
| H2 | HIGH | A double press could POST a new room twice | Fixed: `onSave` and `onBag` return while one is in flight |
| H3 | HIGH | "Add to bag" had no error path in the editor and the configurator; a failing sink left the button spinning | Fixed: both catch and say "The bag did not answer. Try again." |
| H4 | HIGH | The system photo prompt sent the app to `inactive`/`background`, which paused AR and made the first photo fail | Fixed: AR pauses on `background` only, and never while a permission prompt the app opened is up (`ask()` in `gate.native.tsx`) |
| H5 | HIGH | The start-up check could start the camera while the app was in the background, and its promises could reject unhandled | Fixed: every result goes through `settle()`, which pauses unless `AppState.currentState` is `active`; each call is caught |
| — | MEDIUM | Typing a length refit the room on every valid keystroke | Fixed: lengths apply on blur and before save (`commitSize`) |
| — | MEDIUM | A save replaced placement keys and lost the selection; size text typed during a save was lost | Fixed: saves carry an edit version; the selection follows its piece by position |
| — | MEDIUM | Leaving during a first save pulled the customer back to the editor | Fixed: the route only changes while the editor is mounted |
| — | MEDIUM | A session refresh rebuilt the editor and dropped unsaved edits | Fixed: an open room for the same id is kept |
| — | MEDIUM | Moves, turns, adds and removals were silent to screen readers; the row's label hid its position | Fixed: one polite live region announces the piece's new position; the row reads its visible text. Moving focus after a removal is still open |
| — | MEDIUM | `touch-none` blocked page scrolling over the whole plan; small pieces were hard to hit | Partly fixed: touch-action is off only while a piece is held, and footprints have a 12 px hit slop. Mobile browsers read `touch-action` at touchstart, so the first drag may still scroll; NOT VERIFIED on a phone browser |
| — | MEDIUM | `PremiumGate` showed the upsell to members while the check was pending | Fixed: both gates pass `pending` with "Checking your membership" |
| — | MEDIUM | Studio+ is a client unlock the server does not honour until #64 | Expected on this branch: the client opens a gate only on the server's answer (ADR 0014), and main's server has no Studio+ store, so the gate stays shut too (DECISIONS.md D2) |
| — | MEDIUM | The native room list went stale under the editor | Fixed: saves and deletes bump `useRoomsChanged`; the list reads again |
| — | MEDIUM | `await params` outside Suspense for ids not prerendered | Not changed: the product route on main has the same shape and builds; a request to `/spaces/123` on a running server is HANDOFF item B2, NOT VERIFIED |
| — | MEDIUM | The immersive Showroom builds its scene from a fresh pieces array | Not changed: the navigator mounts once when "In 3D" opens and the room does not change while it is open |
| — | MEDIUM | `onBackendChange` was a new function each render | Fixed: a stable callback |
| — | LOW | Whole-project subscriptions in the actions panel; drag redraw allocations; radio group without arrow keys; `ARGate` checking view without a role; `ModelStage` reading the pathname; `withAlpha` assuming `#rrggbb` | Actions panel now selects `project.id`; `withAlpha`'s assumption is documented. The rest are recorded here as open |

## Open after review

- Focus after removing a piece or adding one from the picker.
- Arrow-key movement inside the configurator's material radio group.
- `ModelStage` links move to the product page's buy box once #75 merges (DECISIONS.md D5).
