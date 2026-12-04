# M6 review

## What changed

| Scope item | Where |
| --- | --- |
| 1. Configurator and AR read the selected Medusa variant and apply the Payload material mapped to it, with no reload | `packages/commerce/storefront/spatial.ts` (`readMaterialMappings`, `slotTexturesForVariant`), `selection-store.ts`; `packages/app/storefront/product-detail.ts` (`optionValueIds`, `materialMappings`, `variantOptionsFor`); the product page writes the pick (`screens/roots/ProductScreen.tsx`) |
| 2. Mapping screen lists Medusa option values by `medusa_id` | `packages/payload/src/admin/OptionValueSelect.tsx`, `materialMappings.optionValue` in `collections/Products.ts` (validator `optionValueOnProduct`), `apps/admin-vite/src/routes/_payload/importMap.js` |
| 3. Scale check against Medusa's dimensions | `modelFit` in `collections/Products.ts`, `fetchMedusaDimensions` in `medusa/commerce.ts`; pure `scaleCheck` in `commerce/storefront/spatial.ts` |
| 4. "Add this room to bag" in one action | `packages/commerce/storefront/room-bag.ts`, `bag-store.ts` `addRoomToBag(roomId)`, `client.ts` `cart.addLines`; `apps/medusa/src/api/store/carts/[id]/room-lines/route.ts`; app wrapper `addRoomToBag` in `packages/app/storefront/bag.ts` |

No Payload schema change: `optionValue` stays a text column and now holds the Medusa option value id. Rows saved before M6 keep matching by value; the admin offers a one-click fix.

## Decisions

- D1. Room lines go to Medusa as one request through one `addToCartWorkflow`, so a room lands whole or not at all. Medusa's store API has no batch line route, so M6 adds `room-lines`.
- D2. The room resolves to variants from the Medusa ids already on the Payload product document (`variants[].medusaId`, `optionValues[].medusaId`), so the room read needs no extra Medusa call. With several options per product, the first variant that carries the material wins.
- D3. The scale check reads Medusa first. With no Medusa configured it falls back to Payload `dimensionsMm` and says so in the message.
- D4. W7 (PR #78) owns the configurator, AR and Spaces screens. M6 does not edit them; `HANDOFF-TESTS.md` lists the three call sites W7 switches to. The product page's inline Viro viewer does not retexture; the configurator is the retexturing surface.

## Security pass (`ecc:security-reviewer`)

No CRITICAL or HIGH findings.

| Finding | Severity | Fix |
| --- | --- | --- |
| `room-lines` ownership check failed open when the customer lookup threw | MEDIUM | Fixed: a cart with a `customer_id` needs that customer's token unless the record is a guest (`has_account === false`); a failed lookup answers 404 |
| Repeated calls could grow a line past 8 because the workflow merges | LOW | Fixed: the route adds held and new quantities and refuses over 8 |
| Cart existence oracle (guest cart 200 vs 404) | LOW | Accepted: cart ids are high entropy, as on Medusa's own routes |
| `optionValueOnProduct` uses `overrideAccess` | LOW | Accepted: returns a boolean, product writes are staff or sync only |
| No per-IP rate limit on `room-lines` | LOW | Open: belongs at the edge, same as Medusa's `/line-items` |

## Heuristics (`ux-heuristics-review`)

- H1: the picker shows "Loading option values…" and disables itself; a failed read says so and how to retry.
- H2: entries read `Material: ivory-boucle (optval_…)`, the words a merchant sees in Medusa Admin.
- H5: the picker offers only this product's values; the validator rejects any other id on API writes.
- H9: room-to-bag returns Medusa's reason (stock, off sale) plus the pieces skipped before sending, each with its own reason.

## Gates

Run in this session, exit codes read from the logs.

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck | `pnpm turbo typecheck --filter=@acme/commerce --filter=@acme/app --filter=@acme/payload --filter=medusa --filter=web --filter=mobile --filter=admin-vite` | PASS, 17/17 tasks |
| Typecheck and lint after the review fixes | `pnpm turbo typecheck lint --filter=medusa --filter=@acme/payload --filter=@acme/commerce --force` | PASS, 28/28 tasks |
| Lint | `pnpm turbo lint` (commerce, app, payload, medusa, web, admin-vite) | First run: 3 errors in `OptionValueSelect.tsx`, fixed; rerun PASS |
| Web build | `pnpm --filter web build` | PASS, exit 0 |
| `expo export`, CI matrix | `npx expo export --platform ios` and `--platform android` in `apps/mobile` | PASS, both exit 0 |
| `expo export --platform web` | not in the CI matrix | FAIL in `skia-wasm@0.1.0` `dist/lib/index.js:2311` (`import(/* @vite-ignore */ url)`). The diff does not touch it; not chased |
| Tests | none run | NOT VERIFIED (owner order), see `HANDOFF-TESTS.md` |
