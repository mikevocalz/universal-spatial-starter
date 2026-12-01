# Motion lane blockers

Lane `motion-web`, branch `redesign/motion-web`. Things that stopped or bent a step. No missing Kinetrell symbol was found: every call this lane makes is in the installed package at `189aab3` (see the API table in `docs/motion/GRAMMAR.md`), so nothing here is a Kinetrell lane item.

## M1. `useMaterialSwap` has no 3D renderer to drive

Prompt §3.2 asks for the cloth to change "on the packshot and on the model together". `useMaterialSwap(materialKey)` (`packages/ui/motion-recipes/SwatchCrossfade.{web,native}.tsx`) returns `{ from, to, mix() }` for a renderer to blend by. The product page's inline viewer, `ProductModelStage` from `@acme/spatial/product-model`, takes `model`, `label`, `unavailable` and `lighting` (`packages/app/content/ModelStage.tsx`) and has no material or blend input. The configurator retextures model slots from `slotTexturesForVariant` (`packages/app/configurator/ConfiguratorScreen.tsx:93`) with a hard swap. Wiring `mix()` needs a blend input in the Viro and three.js renderers, which is spatial-lane work, not Kinetrell's. Not wired here.

## M2. One packshot per piece

The asset pack has one packshot per product (`<handle>-packshot.jpg`, `packages/app/storefront/starter-catalog-photos.ts`), not one per cloth, and photographs are never regenerated. So on the product page `SwatchCrossfade` changes the material layer drawn on the packshot (the swatch inset, `MaterialOnPackshot` in `ProductScreen.tsx`), not the packshot itself. If per-cloth packshots are shot, `renderSwatch` can return them without changing the recipe.

## M3. Native bag count is a platform badge

On native the bag count is a badge on the platform rail and tab bar (`NativeShell.tsx`, `navigationBadges`), which grammar rule 5 leaves to the platform. There is no JS view to wrap in `BagCountAnchor`, so `motionRecipes.launchToBag` finds no anchor and counts the landing at once (`store.ts`, `launch`): the count updates and no token flies. `BagTravelLayer` is mounted in `NativeShell` so a native header count can opt in later.

## M4. Motion defined in feature code

Grammar rule 2 puts every definition in `grammar.ts`. Three predate this lane and stay where they are because they belong to the home and media signatures the direction lanes own: `editorialSettle` in `packages/app/screens/roots/HomeMotion.web.tsx` (the home's one entrance), and the `editorial`, `gallery` and `card` frames in `packages/app/screens/storefront-media-kinetrell.web.ts`. Each uses `kineticMotion` tokens only, transform only. `HomeMaterialMotion` plays the grammar's `compiledSwatchCrossfade`. The lane removed the fourth one, `HomeBentoMotion`, because `BentoGrid` now reveals itself.

## M5. Not verified

- Native: every recipe's `.native.tsx` file is on the render path (`ProductScreen`, `BentoGrid`, `PageSections`, `ShowroomRoomScreen`, `NativeShell` are universal), typechecked and covered by the app's jest suite, which renders no simulator. Running them on iOS or Android: NOT VERIFIED (no simulators, owner order).
- 60 fps per moment and LCP on `/` and `/products/[slug]`: NOT VERIFIED here; the performance lane owns the Lighthouse method in §3.4.
- `/spaces/[id]` and `/products/[slug]/configure` carry 3D canvases. Lenis passes over any element marked `data-lenis-prevent`, and nested scrollers scroll themselves, but a canvas that zooms on the wheel without either was not checked in a signed-in session.
