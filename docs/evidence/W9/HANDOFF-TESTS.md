# W9 test handoff

W9 originally deferred testing to the final pass. This matrix separates checks passed in the local follow-through from provider, hosted, and device checks that are still unverified.

## Setup

- Postgres for Payload: `ATELIER_TEST_DATABASE_URL=postgresql://atelier@localhost:54329/atelier_w9_payload_test`, migrated with `DATABASE_URL=… pnpm db:migrate` (W9 migration `20261130_043907_w9_studio_plus`).
- The existing harness: `packages/payload/src/__tests__/load-config.ts` and `integration.test.ts`. Studio+ holders are seeded the way `entitlements.test.ts` seeds an `entitlements` row (`studio_plus`, active, unexpired).
- Two customers (one Free, one Studio+), one designer, one admin. Two published products with `dimensionsMm`, one Materials row with `premium: true` and one without, both offered by the products.

## Payload integration tests (`packages/payload/src/__tests__/studio-plus.integration.test.ts`, to write)

| # | Test | Command | Status |
| --- | --- | --- | --- |
| P1 | Free customer creates a room with a standard finish: 201 | `ATELIER_TEST_DATABASE_URL=… pnpm --filter @acme/payload test` | NOT VERIFIED |
| P2 | Free customer PATCHes a placement to a premium finish: 403, body `data.error = entitlement_required`, `data.feature = premium-materials`; the stored room is unchanged | same | NOT VERIFIED |
| P3 | Studio+ customer saves the same premium finish: 200 | same | NOT VERIFIED |
| P4 | After the Studio+ row expires, the same customer renames the room and moves the premium piece: 200 (grandfathered); adding a second premium piece: 403 | same | NOT VERIFIED |
| P5 | Free customer swaps the product of a premium placement while keeping the key: 403 (pair counts, not key) | same | NOT VERIFIED |
| P6 | Free customer sets `lighting: { preset: 'warm', hour: 17 }`: 403 `feature: lighting`; sending `{ preset: null, hour: null }` or leaving `lighting` out: 200 | same | NOT VERIFIED |
| P7 | `lighting.hour` 5 or 21 or 12.5: 400 | same | NOT VERIFIED |
| P8 | Free cap still answers `feature: unlimited-rooms` on the second room | same | NOT VERIFIED |
| P9 | `POST /payload-api/room-projects/:id/export` signed out: 401; another customer's room: 404; owner with `{}`: 200 `image/png`, 1600×1067, pHYs 150 DPI | same | NOT VERIFIED |
| P10 | Same endpoint `{ resolution: 'high' }`: Free 403 `entitlement_required`; Studio+ 200, 4800×3200, pHYs 300 DPI; `{ resolution: 'huge' }`: 400 | same | NOT VERIFIED |
| P11 | A designer reads a shared room's export (standard): 200; an unshared one: 404 | same | PASSED locally on isolated Postgres, including revoked sharing; regression in `packages/payload/src/__tests__/integration.test.ts` |
| P12 | `POST /payload-api/exports/piece` signed out 401; unpublished product 404; material the product does not offer 400; `high` Free 403, Studio+ 200 | same | NOT VERIFIED |
| P13 | `mediaBytes` ignores `http://`, relative and redirecting URLs and files over 12 MiB (stub `fetch`) | `node --test packages/payload/src/exports/media.test.ts` | PASSED locally, pinned Node 24.22.3; headers and streamed size both checked, no network |
| P14 | `GET /payload-api/showroom-rooms/presentation/:slug`: standard room 200 for anyone; premium room 401 signed out, 403 Free, 200 Studio+ with `Cache-Control: private, no-store`; draft room 404 | same | NOT VERIFIED |
| P15 | `GET /payload-api/showroom-rooms?where[slug][equals]=…` still returns a premium room's pieces and tour to everyone (shopping stays open) | same | NOT VERIFIED |
| P16 | Migration: `pnpm db:migrate` on an empty DB applies `20261130_043907_w9_studio_plus`; `down` removes its six columns and the enum; a second `migrate:create` reports "No schema changes detected" | Fresh isolated Postgres, `migrate`, `migrate:status`, `migrate:create handoff_snapshot_check`; scoped rollback in `integration.test.ts` | PASSED locally; all 12 migrations applied, the diff reported no schema changes, and no blank migration was generated. The CLI's optional blank-file prompt ended on closed stdin. |
| P17 | `migration-sql.test.ts` passes with the new migration (schema-qualified SQL, down never drops a cascaded constraint) | `pnpm --filter @acme/payload test` | NOT VERIFIED |

## Unit tests (to write)

| # | Test | Command | Status |
| --- | --- | --- | --- |
| U1 | `packages/app/lighting/model.ts`: `kelvinToRgb(6500)` ≈ white, `kelvinToRgb(2700)` red > blue; `lightRig` elevation 0 at 6 and 20, 1 at 13; sun direction unit length; `planShadow` points toward the back wall (negative y) at noon | `node --test packages/app/lighting/model.test.ts` | PASSED on `2683f7b3` |
| U2 | `packages/app/spaces/room.ts`: `toPayload` sends `{ preset: null, hour: null }` when lighting is off; `fromPayload` reads `lighting` and rejects an unknown preset | `node --test packages/app/spaces/room-lighting.test.ts` | PASSED on `2683f7b3` |
| U3 | `packages/app/spaces/rooms-client.ts`: a 403 with `feature: premium-materials` maps to `premium-materials`, without a feature to `limit` | `node --test packages/app/spaces/rooms-client.test.ts` | PASSED on `2683f7b3` |
| U4 | `packages/app/showroom/model.ts`: `fetchPresentation` maps 401/403/404 and drops pieces with a non-https URL | `node --test packages/app/showroom/presentation.test.ts` | PASSED on `2683f7b3` |
| U5 | `packages/commerce/storefront/bag-store.ts`: `addRoomDocToBag` merges two placements of one variant into one line; a missing product is skipped with a reason | `pnpm --filter @acme/commerce test` | PASSED on `2683f7b3` |
| U6 | `withDpi` writes a valid pHYs chunk; `exportFileName` strips accents and path characters | `node --test packages/payload/src/exports/resolution.test.ts` | PASSED locally: decoded the 300 DPI pHYs bytes and independently checked the CRC; no Sharp/pngcheck dependency used |
| U7 | `renderRoomPlan`: 0, 1 and 60 pieces in a 30 m × 1 m room; `renderPieceSheet`: standard and high resolution | `node --test packages/payload/src/exports/render.test.ts` | PASSED locally with CanvasKit |
| U8 | `editor.add` picks the first non-premium finish | `node --test packages/app/spaces/editor-store.test.ts` | PASSED on `2683f7b3` |

## Web end-to-end (Playwright, to write)

| # | Flow | Command | Status |
| --- | --- | --- | --- |
| E1 | Free customer on `/products/<handle>/configure`: Lighting shows "Light it by time of day with Studio+"; the paywall link opens the plans; "Download" returns a PNG; "High resolution" is the Studio+ link | `pnpm --filter web exec playwright test studio-plus` | NOT VERIFIED |
| E2 | Studio+ customer: Warm, Evening changes the canvas (screenshot diff against Neutral, Midday); high-resolution download is 4800 px wide | same | NOT VERIFIED |
| E3 | Free customer picks a Studio+ finish in a room, Save shows the premium message with "See Studio+"; "Add this room to bag" still adds every piece | same | NOT VERIFIED |
| E4 | Signed-out shopper adds a piece in a premium finish to the bag from the configurator and checks out with Stripe test card 4242 | same | NOT VERIFIED |

## Device checks

Every row in [DEVICES.md](DEVICES.md): NOT VERIFIED. Commands:

- iOS: `pnpm ios`, then open a product's configurator and a room.
- Android: `pnpm android`.
- Quest 3: `pnpm android:quest`, open a premium Showroom room as a Free and a Studio+ account.
- Sandbox purchase, restore, expiry and refund changing each W9 feature (the W9 "done when"): RevenueCat sandbox on iOS and Android with the accounts above.

## Deployment check

| # | Check | Command | Status |
| --- | --- | --- | --- |
| D1 | On a Vercel preview, `POST /payload-api/room-projects/:id/export` answers a PNG: the traced `canvaskit.wasm` and `Archivo-Variable.ttf` are in the function (`outputFileTracingIncludes`) | `curl -X POST -H 'cookie: …' https://<preview>/payload-api/room-projects/<id>/export -o plan.png` | NOT VERIFIED |
