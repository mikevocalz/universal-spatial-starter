# W7 decisions

Made under the product-decisions rule (decide, record, keep going). Each names what it changes for the lanes still open.

## D1. `room-projects` ships here, with #64's field names

The W7 brief assumed `room-projects` was on main from #64 or #70. It is not: #70 (merged) added the client membership only, and `RoomProjects.ts` lives on PR #64 (`feat/entitlements-sync`), which is open and conflicts with main. Spaces needs the collection to save anything, so W7 adds it.

- Same slug, same `owner`, `name` and `notes` fields, the same "a non-admin always creates for themselves" hook and the same 403 body (`entitlement_required`, `studio_plus`) as #64's file, so the two merge as one collection.
- W7 adds the room itself: `widthMm`, `depthMm`, `heightMm`, `measuredWith`, `placements[]` (product relationship, `materialKey`, `xMm`, `yMm`, `rotationDeg`), `sharedWithDesigner`, `sharedAt`.
- One access change from #64: designers and sales reps read a room only once its owner shares it (`sharedWithDesigner = true`). #64 let them read every room, which no customer agreed to.
- Migration `20261130_020041_w7_room_projects_showroom` (regenerated after #63 merged, so its snapshot includes #63's tables) creates `room_projects`. #64's `20261129_203747_entitlements_sync` creates it too. Whichever PR merges second drops its own `room_projects` statements and regenerates its migration against the merged config; the other tables in #64's migration are untouched.

## D2. The Free cap is enforced now; Studio+ lifts it when #64 lands

The server allows one room per account (`FREE_ROOM_PROJECTS`), checked in `beforeChange` under a per-owner advisory lock so two creates at once cannot both pass a count of zero. Main has no server-side entitlement store, so `rooms/studio-plus.ts` answers "no Studio+" for every account; that is the safe direction under ADR 0014 ("the server decides"). Merging #64 replaces that one function body with `holdsEntitlement(req, userId, 'studio_plus')`. Admins are exempt.

## D3. The advanced editor is the 15° turn, and the server checks it

Free rooms turn pieces in 90° steps; Studio+ adds 15° steps (`advanced-editor` in `packages/billing/src/plans.ts`). The client hides the fine turn behind `PremiumGate`; the server rejects a placement whose rotation is not a whole step for that account, so a bypassed gate saves nothing. Shopping is never gated: "Add this room to bag" and the AR "Add to bag" work on every account.

## D4. Add to bag goes through one sink M6 replaces

`@acme/commerce` reached main with #63 as a provider contract: lines are `{ variantId, quantity }` on a cart the app already holds. There is no single add-to-bag call yet; PR #75 (M5) builds the bag store on top of it, and M6 maps a material choice to a variant. `packages/app/spaces/bag-handoff.ts` defines `RoomBagSink { add(lines) }` and `addLinesToBag(lines)`. The default sink writes main's bag store, which holds piece and material only and is priced on the server (law 9). M6 installs the Medusa cart with `setRoomBagSink(...)`; the editor, the configurator and the AR screen keep calling `addLinesToBag`. No M5 file is touched.

## D5. Product-page links live in `ModelStage`, not `ProductScreen`

`ProductScreen.tsx` is in PR #75. The "Choose materials in 3D" and "View in your room" links render inside `content/ModelStage.tsx`, which shows only when a product has an approved model, and only when the current route is `/products/<handle>` (`content/product-route.ts`). After #75 merges, the links can move into the buy box in one edit.

## D6. The floor plan is Skia, its input is plain RN

`@acme/ui/floor-plan` draws the room, grid, walls and footprints with `react-native-skia` (CanvasKit on web through `SkiaWebGate`, as the charts do). Touch goes through the RN responder system on a wrapping view, so one code path serves web and native. A drag shows on the plan and is committed once, on release. Every action on the plan also exists as a button in the piece list, which is the keyboard and screen-reader path.

## D7. Showroom rooms are a new collection

There was nothing to read curated rooms from. `showroom-rooms` holds a title, slug, summary, hero photograph, pieces (products) and a tour (heading, body, photograph per stop), with drafts. Merchandisers, designers and admins edit; customers read published rooms. This is a schema change after W5 (section 9, item 14); the decision is recorded here instead of stopping the lane.

## D8. Lengths are entered in feet and inches

ADR 0007 decision 1: manual entry in feet and inches, stored in millimetres. The editor accepts `13' 6"`, `13′ 6″`, `13 ft 6 in`, `162"` and bare feet, and shows lengths the same way. The AR measure screen hands over millimetres.

## D9. Immersive Showroom on Meta Horizon only

`packages/spatial` routes headset immersion through `ViroXRSceneNavigator` on Meta Horizon (`SpatialViroExperience.native.tsx`). The Showroom reuses that path: every piece at true size on a floor-origin arc in front of the user, no locomotion. PICO immerses through expo-pico's own entry and visionOS has no immersive host here, so both get the inline viewer.
