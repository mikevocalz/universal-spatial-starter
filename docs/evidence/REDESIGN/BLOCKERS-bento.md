# Blockers: bento lane

All three closed on 2026-12-01 in `redesign/bento-defs`.

1. **Bento block could not bind a module to data. Closed.** Rows now carry `source` (`BENTO_SOURCES` in `packages/ui/bento/rules.ts`, default `editorial`), `sourcePosition` for the showroom sources, `product` for the product source, and an optional `compactOrder` for the phone order. `image` is required only for editorial rows. Save validation runs `bentoProblems` and `bentoSourceProblems`. Migration `packages/payload/src/migrations/20261201_120000_bento_sources.ts` adds those four columns (plus the source enum, the product foreign key and its index) to the page and version tables, and nothing else. `packages/app/content/bento-sources.ts` fills bound modules from the existing read paths: `listRooms`, `listMySlots`, `listOpenSlots`, `fetchShowroom`, Medusa `products.byHandle`, `products.byIds` and `orders.list` through `formatMoney`, the wishlist, and the entitlements store. Each module has six states: loading, ready, empty, signed out, offline and error.
2. **`/studio-plus` had no route. Closed.** No Studio+ landing existed under another path. `/account/membership` is the member's status screen (a stack screen in the account stack) and `/account/membership/plans` is the purchase flow, so neither could take B7 or a drawer entry. `/studio-plus` is now live in the registry (drawer, Design services) with route files in `apps/web/app/(shell)/studio-plus` and `apps/mobile/app/studio-plus.tsx`, and links to both membership screens.
3. **No `pages` docs for the routes. Closed.** `packages/payload/src/seed/route-bentos.ts` seeds "spaces" (B4), "showroom" (B5), "account" (B6) and "studio-plus" (B7); `seedContent` writes each once. `route-bentos.test.ts` checks every page against the save validation, the `BENTO_DEFINITIONS` bindings and the app's model.

## Still open

- Direction A ("Sample book") tokens are not in `packages/theme` yet. The bento modules use semantic tokens and switch when build-core lands them.
