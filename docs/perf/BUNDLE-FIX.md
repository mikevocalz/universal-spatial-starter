# Bundle budget fix after the ATELIER navigation merges

Main failed the `bundle-size` job at 7bf00d6c (CI run 46565057784). Six web routes and both Hermes bundles were over budget. The budgets in `docs/perf/budgets.json` are unchanged. The fix removes code from the bundles.

Method: the web build and `docs/perf/scripts/web-sizes.mjs` ran exactly as in `.github/workflows/ci.yml`, and both native exports ran with the CI flags (`EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1`, `EXPO_UNSTABLE_TREE_SHAKING=1`). "Before" is the CI report for 7bf00d6c. "After" was measured on macOS, then checked with `docs/perf/scripts/check-budgets.py`. The bytecode-to-JS ratio of a local export (1.2747) matches the CI report for 7bf00d6c (1.2740), so macOS and Linux numbers are comparable. The CI run on this PR is the final measurement. To find what each route loads, a throwaway build with `productionBrowserSourceMaps` gave the module list per chunk. Nothing from that build is committed.

## Results

First-load JS, gzip, bytes.

| Route | Before (CI) | After | Budget |
| --- | ---: | ---: | ---: |
| /products/[slug] | 354,420 | 256,534 | 277,857 |
| /products/[slug]/configure | 358,028 | 251,648 | 272,519 |
| /search | 250,566 | 190,445 | 194,399 |
| /shop | 250,549 | 190,438 | 217,036 |
| /home (no budget, median 251,083) | 267,816 | 213,661 | |
| /spaces/[id] | 363,278 | 343,315 | 361,625 |
| /spaces | 311,885 | 307,119 | 313,025 |
| /showroom/[slug] | 247,316 | 239,228 | 248,130 |
| /wishlist | 234,870 | 226,203 | 240,444 |
| /account | 261,333 | 256,922 | 263,362 |
| /notifications | 190,435 | 185,920 | 194,377 |
| /_not-found | 136,898 | 136,898 | 139,514 |

Most other routes shrank by 3 to 9 KB, from the shared shell changes below and the select changes. The `/labs/directions` routes are within 100 bytes of before.

| Hermes bundle | Before (CI) | After | Budget |
| --- | ---: | ---: | ---: |
| ios | 8,852,024 | 8,459,480 | 8,754,676 |
| android | 9,121,628 | 8,730,008 | 9,039,908 |

Storybook is 2,993,425 against 3,077,239. Web `/search` has the least headroom, 3,954 bytes. Three new routes (`/home`, `/labs`, `/orders/[id]`) still have no entry in `budgets.json` and are checked against the median; they pass with 37 KB, 15 KB and 23 KB to spare. Adding their entries is a budget edit, so it is left to the owner.

## What was in the routes and what changed

**Product page and configurator (-98 KB and -106 KB).**
- `Select` imported `VisualSelect` statically, and `VisualSelect` imported `ResponsiveDialog`, which brings the dialog, the bottom sheet and the Kinetrell and GSAP motion runtime. Only the phone and tablet path of `VisualSelect` opens a dialog, and the web list opens inline. `ResponsiveDialog` is now a lazy import, and the picture list itself loads only when an option has a preview.
- The wishlist toggle pulled in the Better Auth client, its fetch layer, the passkey browser module and the wishlist store (about 40 KB gzip). It moved to `WishlistToggle.tsx` and loads behind a Suspense boundary that keeps the row's height.
- The configurator's Studio+ lighting and design-sheet export, with the entitlements and Better Auth clients, moved to `StudioSections.tsx`, loaded after the viewer and material choices render.
- The product page and configurator use `SemanticSelect` (see below).

**Search and shop (-60 KB and -60 KB).**
- Both routes use the catalog section. It imported `PlainSelect`, which imports `tailwind-merge` directly and `tailwind-variants` through `select-look.ts`. That is about 250 KB of source for a sort dropdown. The semantic skin now lives in `SemanticSelect.web.tsx` and `select-semantic.ts` and uses neither library. The kit skin is unchanged and imports them as before.
- The product grid (`CatalogGrid.tsx`) loads in parallel with the first catalog request, so the image component, the product mapper and the bundled photo manifest are not in the route's first chunk.
- `photoSource` moved out of `PageSections.tsx` into `content/photo-source.ts`, so the catalog no longer imports the whole Payload page renderer and bento grid.

**Home (-54 KB).** `HomeMotion.web.tsx` imported `kinetrell/web/gsap` statically, so GSAP (about 380 KB of source) was in the first load. The three recipes now live in `home-motion-kinetrell.web.ts` and load on the first reveal. Reduced-motion users never load them, and the page content never waits for them. Motion still goes through Kinetrell; there is no direct GSAP or Lenis import.

**Spaces editor (-20 KB).** The delete dialog (`ConfirmDestructive` and its motion) is a lazy import and mounts when it first opens.

**Every shell route (-3 to 5 KB).**
- `nextjs-toploader` and `nprogress` loaded in the shell chunk. They now load beside the page (`apps/web/app/(shell)/top-loader.tsx`).
- The checkout store was created in `storefront/bag.ts`, which every route's shell imports for the bag count. It moved to `storefront/checkout.ts`, imported only by checkout, confirmation and the sign-in effect.

## Hermes

The 1.1 percent regression came from four sources, measured with `source-map-explorer` on the CI JS bundles for 6ac8dfcb (last green) and 7bf00d6c.

1. **`tailwind-merge` in the native bundle (+32 KB JS).** `@acme/ui/PlainSelect` was exported as a bare file path, `./PlainSelect.tsx`. Metro does not apply platform extensions to an explicit exports entry, and that file re-exports `./PlainSelect.web`, so the web select and `tailwind-merge` shipped in the iOS and Android bundles. `PlainSelect` and `SemanticSelect` now use `react-native` and `default` export conditions, the way `icons` and `haptics` already do.
2. **RevenueCat 11.1.0 (+17 KB JS).** Commit 7b848ef3 pinned `react-native-purchases` and `-ui` to 11.1.0 because SDK 12 needs SwiftPM. The 11.x SDK does not tree-shake as well as 12.0.0. The pin stays.
3. **The Medusa SDK's admin client (-318 KB bytecode).** `new Medusa()` also constructs `Admin` and `Auth`, which the storefront never calls. Metro cannot drop code that a constructor references, and the package is not marked side-effect free, so about 95 KB of JS sat in the app bundle since M5. `createCommerceClient` now builds `Client` and `Store` directly. The package's exports map has no entry for those files, so `patches/@medusajs__js-sdk@2.23.1.patch` adds two subpaths. The server adapter in `packages/commerce/src/medusa.ts` still uses the full class.
4. New screens (Home, the catalog, the Studio+ sections, about 30 KB JS) are real features and stay.

The size of the Medusa change is why both bundles end near 300 KB under budget. The budgets stay where they are; a later PR can tighten them once CI has measured the new baseline.

## Tried and dropped

- Excluding web forks, stories and tests from Uniwind's `@source` scan in `apps/mobile/global.css` cut about 28 KB of JS from the style map. It was dropped because the Medusa change made it unnecessary, and a stale exclude would unstyle a native screen without any error.
- Marking `@medusajs/js-sdk` as `sideEffects: false` changed the bundle by 188 bytes. Expo's tree shaker still kept the admin modules.

## Checks run

`pnpm typecheck`, `pnpm lint`, package tests (`packages/app` including the jest native suite, `packages/ui`, `packages/commerce`, `apps/web`), the web build with the CI commands, `check-budgets.py`, `expo export` for ios and android with Hermes, and the Storybook build.
