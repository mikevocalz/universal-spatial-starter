# M6 tests and device checks to run

Owner order for this lane: no tests and no devices. Nothing below was run. Every item is **NOT VERIFIED**. Run from the repo root after `pnpm install`.

## Unit (node --test)

| Id | What it proves | Command | Status |
| --- | --- | --- | --- |
| U1 | `slotTexturesForVariant` picks the row by option value id, falls back to the legacy value string, and returns `url: null` for slots the variant does not map | `pnpm --filter @acme/commerce test` (add `storefront/spatial.test.ts`) | NOT VERIFIED |
| U2 | `scaleCheck` / `describeScaleCheck`: match within 2%, mismatch per axis, `no-dimensions` when any Medusa field is missing; `length` maps to depth | same | NOT VERIFIED |
| U3 | `resolveRoom`: merges repeats into one line, caps a line at 8, skips a missing product and a material with no variant, caps at 60 lines | same (add `storefront/room-bag.test.ts`) | NOT VERIFIED |
| U4 | `bagStore.addRoomToBag`: creates a cart when none, one `addLines` call, `added` equals the piece delta, a refused add returns `ok: false` with Medusa's message and leaves the cart unchanged | same (extend `storefront/commerce.test.ts`) | NOT VERIFIED |
| U5 | `payloadRoomSource` rejects ids outside `[A-Za-z0-9-]{1,64}` before any fetch; maps 401/403/404 | same | NOT VERIFIED |
| U6 | `productDetail` carries `optionValueIds` and `materialMappings`; `variantOptionsFor` output drives U1 | `pnpm --filter @acme/app test -- product-detail` | NOT VERIFIED |
| U7 | `selectionStore` keeps 40 products, drops the oldest, ignores a repeat select | `pnpm --filter @acme/commerce test` | NOT VERIFIED |

## Integration (real Medusa and Payload on throwaway Neon branches)

| Id | What it proves | Command | Status |
| --- | --- | --- | --- |
| I1 | `POST /store/carts/:id/room-lines` adds every line in one workflow; one out-of-stock variant fails the whole request and the cart is unchanged | `pnpm --filter medusa test:integration:http -- storefront` (add a case to `integration-tests/http/storefront.spec.ts`) | NOT VERIFIED |
| I2 | The route rejects: malformed cart id, more than 60 lines, a duplicate variant, quantity 0 or 9, a variant outside the web channel | same | NOT VERIFIED |
| I3 | A signed-in customer's cart refuses `room-lines` without that customer's bearer token (answers 404) and accepts it with the token; a guest cart needs no token | same | NOT VERIFIED |
| I4 | `materialMappings.optionValue` rejects a value that is not an `option-values.medusaId` of the product's options, and accepts one that is | `pnpm --filter @acme/payload test -- content.integration` (update the two cases at lines ~230 that still send `ivory-boucle`) | NOT VERIFIED |
| I5 | `modelFit` reads Medusa's width/length/height: match, mismatch, no dimensions, Medusa down (message, no throw), Medusa not configured (falls back to `dimensionsMm` and says so) | same, with a stub Medusa | NOT VERIFIED |
| I6 | Storefront spec still passes with `room-lines` registered in `middlewares.ts` | `pnpm --filter medusa test:integration:http` | NOT VERIFIED |

## Device and browser checks

| Id | Check | How | Status |
| --- | --- | --- | --- |
| D1 | Web product page: change fabric, price and stock update, then open the configurator; it shows the same fabric, and switching fabric there retextures with no model reload (network panel shows no second GLB request) | `pnpm dev:stack`, open `/products/<handle>` | NOT VERIFIED |
| D2 | iOS and Android: same as D1 in the app | `pnpm ios` / `pnpm android` | NOT VERIFIED |
| D3 | AR placement applies the picked variant's material (needs W7 to read `selectionStore` and `slotTexturesForVariant`, see below) | device build, `/products/<handle>/ar` | NOT VERIFIED |
| D4 | A saved room with 3 pieces goes to the bag in one tap; the bag count rises by 3; checkout opens with all three lines | Spaces, "Add this room to bag" | NOT VERIFIED |
| D5 | Payload admin: a product's mapping row lists its option values as `Option: value (optval_…)`; a pre-M6 row offers "Use optval_…" | `pnpm --filter admin-vite dev` | NOT VERIFIED |
| D6 | Payload admin: "Model scale check" names Medusa as the source and flags a 5% off model | same | NOT VERIFIED |

## For the W7 lane (PR #78) once both are on main

- Configurator and AR: replace `m.optionValue === material` with `slotTexturesForVariant(detail.materialMappings, variantOptionsFor(variant), tileUrl)`, and seed the picked fabric from `selectionStore.getState().byHandle[handle]`. After M6, mapping rows hold Medusa option value ids, so W7's current match by material key finds nothing on rows saved through the new picker.
- Spaces: call `addRoomToBag(roomId)` from `packages/app/storefront/bag.ts` for "Add this room to bag". `setRoomBagSink` stays for single pieces until it is rewired to `bagStore.add(variantId)`.
