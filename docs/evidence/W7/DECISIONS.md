# W7 decisions

Made under the product-decisions rule (decide, record, keep going). Each names what it changes for the lanes still open.

## D1. `room-projects` is #64's collection, with the room added

#64 merged while W7 was open and brought `room-projects` (owner, name, notes, the Free cap and the export stub). W7 keeps all of it and adds the room itself: `widthMm`, `depthMm`, `heightMm` (with defaults, so a room created by name alone still saves), `measuredWith`, `placements[]` (product relationship, `materialKey`, `xMm`, `yMm`, `rotationDeg`), `sharedWithDesigner` and `sharedAt`. Migration `20261130_021456_w7_room_layout_showroom` adds those columns and the Showroom tables; it creates nothing #64 made.

Two access changes from #64:

- Designers and sales reps read a room only once its owner shares it (`sharedWithDesigner = true`). #64 let them read every room, which no customer agreed to. The `room-projects` row in `packages/payload/src/__tests__/access-matrix.test.ts` still expects #64's rule; updating it is HANDOFF-TESTS item I6.
- The `owner` field reads for admins and the room's owner only, so staff reading a shared room cannot filter on the owner's account (REVIEW.md, M2).

## D2. Free cap and Studio+ come from #64's entitlement store

The server allows one room per Free account (`FREE_ROOM_PROJECTS`), counted in `beforeChange` under #64's `lockKey` advisory lock. Studio+ is `holdsEntitlement(req, owner, 'studio_plus')` from #64, so the cap and the rotation step lift for members from the server's own records (ADR 0014). Admins are exempt.

## D3. The advanced editor is the 15° turn, and the server checks it

Free rooms turn pieces in 90° steps; Studio+ adds 15° steps (`advanced-editor` in `packages/billing/src/plans.ts`). The client hides the fine turn behind `PremiumGate`; the server rejects a placement whose rotation is not a whole step for that account, so a bypassed gate saves nothing. Shopping is never gated: "Add this room to bag" and the AR "Add to bag" work on every account.

## D4. Bag calls use M6's variants directly

The first W7 push called the bag through a sink (`packages/app/spaces/bag-handoff.ts`) because M6 (#81) was not on main, and hid the three bag buttons until one was installed. With #81 merged the sink is gone and the buttons show again:

- The room editor saves unsaved changes first, then calls `addRoomToBag(roomId)` from `packages/app/storefront/bag.ts`. Its result is shown as is: pieces added, pieces skipped (no Medusa product, or a material with no variant), or the reason nothing was added.
- The configurator and AR read the product through `useProduct(handle)` (Medusa, with the Payload content and mapping rows on it). Their picker is the product's Medusa options, and their "Add to bag" is `bagStore.add(variantId, 1)`, the same call as the product page's buy box.
- Retexturing uses `slotTexturesForVariant` from `@acme/commerce/storefront/spatial`, so mapping rows saved with `optval_` ids match, and rows that still hold the option value match too.
- The starting fabric is the product page's pick in `selectionStore` (`packages/app/storefront/picked-variant.ts`). A pick made in the configurator or AR is written back, so the product page shows it on return.
- The AR scene draws the approved model in its own finish; it does not retexture by fabric yet. The fabric is shown as text and is the variant the bag adds. NOT VERIFIED on a device.

## D5. Product-page links live in `ModelStage`, not `ProductScreen`

`ProductScreen.tsx` was in PR #75 while W7 was built. The "Choose materials in 3D" and "View in your room" links render inside `content/ModelStage.tsx`, which shows only when a product has an approved model, and only when the current route is `/products/<handle>` (`content/product-route.ts`). After #75 merges, the links can move into the buy box in one edit.

## D6. The floor plan is Skia, its input is plain RN

`@acme/ui/floor-plan` draws the room, grid, walls and footprints with `react-native-skia` (CanvasKit on web through `SkiaWebGate`, as the charts do). Touch goes through the RN responder system on a wrapping view, so one code path serves web and native. A drag shows on the plan and is committed once, on release. Every action on the plan also exists as a button in the piece list, which is the keyboard and screen-reader path.

## D7. Showroom rooms are a new collection

There was nothing to read curated rooms from. `showroom-rooms` holds a title, slug, summary, hero photograph, pieces (products) and a tour (heading, body, photograph per stop), with drafts. Merchandisers, designers and admins edit; customers read published rooms. This is a schema change after W5 (section 9, item 14); the decision is recorded here instead of stopping the lane.

## D8. Lengths are entered in feet and inches

ADR 0007 decision 1: manual entry in feet and inches, stored in millimetres. The editor accepts `13' 6"`, `13′ 6″`, `13 ft 6 in`, `162"` and bare feet, and shows lengths the same way. The AR measure screen hands over millimetres.

## D9. Immersive Showroom on Meta Horizon only

`packages/spatial` routes headset immersion through `ViroXRSceneNavigator` on Meta Horizon (`SpatialViroExperience.native.tsx`). The Showroom reuses that path: every piece at true size on a floor-origin arc in front of the user, no locomotion. PICO immerses through expo-pico's own entry and visionOS has no immersive host here, so both get the inline viewer.
