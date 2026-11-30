# W7 tests and device checks to run

The owner moved every test suite and device run to the end of the program (2026-11-29). W7 wrote no tests and ran none. Each item below is NOT VERIFIED and says what to write or run.

Run everything from the repo root after `pnpm install --frozen-lockfile`. Payload items need Postgres: `ATELIER_TEST_DATABASE_URL=postgresql://<user>@localhost:<port>/<db>`.

## Unit tests to write (node --test, no device)

| Item | File to add | What it asserts | Command | Status |
| --- | --- | --- | --- | --- |
| U1 | `packages/app/spaces/room.test.ts` | `rotatedExtent` swaps width and depth at 90° and 270°; `keepInside` keeps every corner inside the walls and centres a piece larger than the room; `overlapping` flags overlap and ignores touching edges; `roomBagLines` groups two oak chairs into one line of two; `toPayload` then `fromPayload` (with a depth-2 product) gives back the same placements; `parseFeetInches` reads `13' 6"`, `13′ 6″`, `13 ft 6 in`, `162"`, `13.5` and rejects `abc`; `formatFeetInches(4115)` is `13′ 6″` | `node --test packages/app/spaces/room.test.ts` | NOT VERIFIED |
| U2 | `packages/app/spaces/editor-store.test.ts` | `setSizeDraft` with an invalid length changes the text only; a valid one refits pieces; `add` refuses past `MAX_PLACEMENTS`; `rotate` with step 90 never yields 15; `saved` with edits in flight keeps them and stays dirty | `node --test packages/app/spaces/editor-store.test.ts` | NOT VERIFIED |
| U3 | `packages/app/spaces/rooms-client.test.ts` | With a stub `fetch`: 401 → `signed-out`; 403 with `errors[0].data.error = entitlement_required` → `limit`; 404 → `not-found`; 400 → `invalid` with the message; a thrown fetch → `offline`; POST vs PATCH chosen by `id` | `node --test packages/app/spaces/rooms-client.test.ts` | NOT VERIFIED |
| U4 | `packages/app/storefront/picked-variant.test.ts` | `initialChoice` returns the stored variant's options when its id is one of the product's variants, else `defaultChoice`; `variantLabel` joins option labels and falls back to the variant title | `node --test packages/app/storefront/picked-variant.test.ts` | NOT VERIFIED |
| U5 | `packages/app/showroom/model.test.ts` | `showroomRoom` drops tour stops without an image, reads `widthM` from `dimensionsMm.width`, keeps pieces without an approved model with `model: null` | `node --test packages/app/showroom/model.test.ts` | NOT VERIFIED |
| U6 | `packages/spatial/showroom/layout.test.ts` | `arcSlots` keeps neighbours at least `GAP_M` apart, never passes ±50°, and faces each slot at the origin | `node --test packages/spatial/showroom/layout.test.ts` | NOT VERIFIED |
| U7 | `packages/app/spaces/measure/measured-room.test.ts` | Metres to whole mm, width and depth clamped to 1000–30000, height checked 1000–8000 | `node --test packages/app/spaces/measure/measured-room.test.ts` | NOT VERIFIED |
| U8 | `packages/payload/src/rooms/rules.test.ts` | `placementProblems` rejects a centre outside the room, a fractional or negative rotation and a 15° turn at step 90 | `pnpm --filter @acme/payload test` | NOT VERIFIED |
| U9 | `packages/app/content/product-route.test.ts` | `handleFromPath('/products/arc-sofa')` is `arc-sofa`; `/products/arc-sofa/configure` and `/pages/x` are null | `node --test packages/app/content/product-route.test.ts` | NOT VERIFIED |

## Integration tests to write (Payload on Postgres)

| Item | File | What it asserts | Command | Status |
| --- | --- | --- | --- | --- |
| I1 | extend `packages/payload/src/__tests__/integration.test.ts` | A customer creates one room (201); the second answers 403 with `entitlement_required`; two creates in parallel give exactly one 201 | `ATELIER_TEST_DATABASE_URL=… pnpm --filter @acme/payload test` | NOT VERIFIED |
| I2 | same | A customer cannot read, PATCH or DELETE another customer's room; a `designer` reads it only while `sharedWithDesigner` is true; `sharedAt` is set by the server on first share and cleared on unshare | same | NOT VERIFIED |
| I3 | same | A body with `owner` set to someone else is created for the caller; an admin may set any owner | same | NOT VERIFIED |
| I4 | same | PATCH with `rotationDeg: 15` answers 400 for a Free account; `xMm` past the width answers 400 | same | NOT VERIFIED |
| I5 | same | `showroom-rooms`: anonymous reads see published rooms only; a `customer` cannot create; a `designer` can | same | NOT VERIFIED |
| I6 | `packages/payload/src/__tests__/access-matrix.test.ts` | `room-projects` read: designers and sales reps get their own rooms or `{ sharedWithDesigner: { equals: true } }` (DECISIONS.md D1); `showroom-rooms` row (staff or published, designers edit); `showroom-rooms` is in the drafted list | `node --test src/__tests__/access-matrix.test.ts` in `packages/payload` | PASS (local, 128 of 128, 2026-11-29) |
| I7 | migration | `pnpm db:migrate` on an empty database, then `pnpm db:migrate:status` shows `20261130_021456_w7_room_layout_showroom` applied, then `down` drops both collections' tables | `DATABASE_URL=… pnpm --filter @acme/payload migrate` | NOT VERIFIED (it was applied once on a scratch database while generating it; up only, no down) |

## Browser checks (Playwright or argent on Chromium)

| Item | Scenario | Status |
| --- | --- | --- |
| B1 | `/spaces` signed out → sign-in panel; sign in → empty state with "Start a room" | NOT VERIFIED |
| B2 | `/spaces/new`: type `13' 6"`, `11' 10"`, `8'`; add two pieces from the picker; drag one on the plan; turn one 90°; pick a material; Save; the URL becomes `/spaces/<id>`; reload: same plan, same numbers | NOT VERIFIED |
| B3 | The same flow with the keyboard only (Tab, Enter, Space) | NOT VERIFIED |
| B4 | Second room on the same account → Studio+ panel instead of the start buttons | NOT VERIFIED |
| B5 | Without M6's sink the room, configurator and AR screens show no bag button; with it, "Add this room to bag" saves first, then `/bag` lists one line per piece and material | NOT VERIFIED |
| B6 | `/products/<handle>/configure` on Chrome (WebGPU) and with `--disable-features=WebGPU` (WebGL2): model draws; picking each material changes the texture (screenshot diff) | NOT VERIFIED |
| B7 | `/showroom` and `/showroom/<slug>` with a published room: hero, tour, pieces, links to product and configurator | NOT VERIFIED |
| B8 | Axe scan of `/spaces/new`, `/products/<handle>/configure`, `/showroom/<slug>`: no serious or critical findings | NOT VERIFIED |
| B9 | 320 px and 1440 px, light and dark, for the three screens above | NOT VERIFIED |

## Native builds and device checks

| Item | Command or scenario | Status |
| --- | --- | --- |
| N1 | iOS compile: `lockf -k /Volumes/QNX/tmp/native-build.lock` around `npx expo prebuild --clean --no-install` then `xcodebuild … -sdk iphonesimulator build` (as in `/Volumes/QNX/work/atelier-m5-gates.sh`) | NOT VERIFIED |
| N2 | Android compile: same lock, `GRADLE_USER_HOME=/Volumes/QNX/cache/gradle-uss ./gradlew :app:assembleDebug` | NOT VERIFIED |
| N3 | iOS `NSCameraUsageDescription` in `apps/mobile/app.config.ts` still names only the Camera Lab; reword it to cover AR placement and room measuring before submission (the Viro plugin does not overwrite an existing string, `withViroIos.ts:418`) | NOT VERIFIED |
| D1–D24 | Every row of [DEVICES.md](DEVICES.md) | NOT VERIFIED |

## Performance

| Item | How | Status |
| --- | --- | --- |
| P1 | AR placement and measure: Xcode Instruments (Core Animation FPS) on an iPhone; Android GPU profiler on a mid-range phone; 10-minute session for thermal sustain | NOT VERIFIED |
| P2 | Floor plan drag with 20 and 60 pieces: React Profiler commit time per move, and the RN perf monitor's UI and JS fps | NOT VERIFIED |
| P3 | Configurator: Chrome performance trace while orbiting; `renderer.info` draw calls | NOT VERIFIED |
| P4 | Showroom immersive: `metavr` perf trace on Quest 2 with a 6-piece room | NOT VERIFIED |
| P5 | Web bundle: `node docs/perf/scripts/web-sizes.mjs apps/web .next` against `docs/perf/budgets.json` | NOT VERIFIED |
