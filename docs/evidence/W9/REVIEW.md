# W9 review

## What W9 adds

| Feature (packages/billing plans) | Client | Server gate |
| --- | --- | --- |
| `lighting` | `packages/app/lighting/model.ts`: one daylight-and-lamps rig (Kelvin presets 2700/4000/6500 K, sun from 6:00 to 20:00 peaking at 55°). three.js reads it in `configurator-scene.ts` (hemisphere fill and a key aimed at the model); Viro reads it in `packages/spatial/ProductModelScene.tsx` through a store; the Skia floor plan draws a daylight wash from the front wall and one blurred shadow layer. Controls (`LightingControls.tsx`) sit in `PremiumGate feature="lighting"` in the configurator and the room editor | `room-projects.lighting` (preset, hour). `checkRoom` refuses a Free save that sets a new value, judged on the stored value merged with the change (403 `feature: lighting`). The configurator's lighting is a view-only preview with nothing saved, so it has only the UI gate |
| `hires-export` | `packages/app/exports`: Download (standard) for every signed-in customer; High resolution inside `PremiumGate feature="hires-export"`. Web downloads through an object URL; iOS writes to the cache and opens the share sheet; Android asks for a folder | `POST /payload-api/room-projects/:id/export` and `POST /payload-api/exports/piece` render a PNG with CanvasKit on the server: 1600 px at 150 DPI, or 4800 px at 300 DPI after `requireEntitlement(req, 'studio_plus')` |
| `premium-materials` | `materials.premium` read into `ProductView.materials` and the room editor's options. The configurator labels a Studio+ finish and lets anyone preview it and add it to the bag | `checkRoom` refuses a Free save that adds a new product-and-finish pair whose material is premium (403 `feature: premium-materials`). Pairs already saved are kept after a membership ends |
| `xr-presentations` | `showroom-rooms.premium`; the headset's "In 3D" button sits in `PremiumGate feature="xr-presentations"`, and the immersive room opens only with pieces from the server | `GET /payload-api/showroom-rooms/presentation/:slug` answers a premium room's pieces only after `requireEntitlement` |

Shopping stays open. Nothing in the bag, checkout or Stripe path reads an entitlement. A room the server refuses to save (Free room cap, a Studio+ finish or setting, or an ended session) still goes to the bag: `addUnsavedRoomToBag` reads the public catalogue and sends the variants through `addRoomDocToBag`, the same Medusa request a saved room uses. RevenueCat and Stripe do not meet in any W9 file.

## Decisions

- **Server-side raster with CanvasKit, no new rasterizer.** `canvaskit-wasm` 0.42.0 (the newest; published 2026-08-18, past the 24 h gate) is already the engine behind React Native Skia's web build. sharp would need system fonts for SVG text, and a Vercel function has none. CanvasKit draws with Archivo from `packages/assets/fonts`, so the sheet uses the app's text face. It runs as a server external package, and `outputFileTracingIncludes` names the wasm and the font for the `payload-api` route.
- **The configured-piece export is a design sheet rendered on the server**, not a capture of the browser canvas. A client render cannot be gated: any client can render at any size. The sheet has the product photograph, the chosen finish's swatch and name, and the measurements.
- **The presentation gate covers the presentation.** A premium room's page, its tour and its pieces stay public, and so do the pieces' models: every product page's 3D preview needs them, and the spec keeps "Basic AR previews" Free. Studio+ buys the curated room assembled for a headset. Stripping models from public reads would break the Free product previews. The security review (MEDIUM-3) asked for this to be stated.
- **Grandfathering.** A Studio+ finish saved while the membership was active stays in the room after it lapses, and the room can still be renamed, moved and shared. Only new premium pairs are refused. Lighting works the same way: a lapsed member keeps the stored setting but cannot change it.
- **The migration was cut by hand.** `payload migrate:create` diffed against main's M5 snapshot, which predates W7 and W8, so the raw output re-created `showroom_rooms`, `room_projects_placements` and the room size columns. `20261130_043907_w9_studio_plus.ts` keeps only W9's columns: `materials.premium` (with its index), `room_projects.lighting_preset` (new enum) and `lighting_hour`, `showroom_rooms.premium` and `_showroom_rooms_v.version_premium`. The `.json` snapshot written beside it is the full schema at W9, so the next `migrate:create` diffs against the right baseline.

## Checks run in this session

| Check | Command | Result |
| --- | --- | --- |
| Migration applies after main's eleven | `DATABASE_URL=postgresql://atelier@localhost:54329/atelier_w9_payload pnpm --filter @acme/payload migrate` (fresh DB) | PASS: `Migrated: 20261130_043907_w9_studio_plus` |
| No schema drift after it | `pnpm --filter @acme/payload migrate:create check_w9` on the same DB | PASS: "No schema changes detected" (the CLI then waited at its blank-migration prompt; no file was written) |
| Exports render | `node /Volumes/QNX/tmp/w9-render.ts` (renders both sheets with sample data) | PASS: room 1600×1067 in 92 ms, 4800×3200 in 492 ms with a pHYs chunk; piece sheet 1600×1067. Images checked by eye |
| Image header reader | `encodedSize` on the 4800×3200 PNG and a 320×200 JPEG, compared with `sips` | PASS |
| Node type stripping accepts every new or changed `.ts` in payload, app and commerce | `node -e "require('node:module').stripTypeScriptTypes(…)"` over each file | PASS (no parameter properties anywhere in W9) |
| Typecheck and lint | `npx turbo typecheck lint` for payload, app, ui, spatial, commerce, web, mobile | PASS after the review fixes (see PERF.md for the build gates) |

## Reviews

### ecc:security-reviewer (on 542e872): no CRITICAL or HIGH

| Finding | Fix |
| --- | --- |
| MEDIUM-1: exports unbounded (synchronous CanvasKit, about 60 MB per high render; decoding an image of any pixel size) | `exports/limits.ts`: two renders at once per process, 20 standard and 6 high per person per minute, 429 with `Retry-After` past that. `exports/image-size.ts` reads PNG, JPEG and WebP headers and nothing over 36 MP is decoded |
| MEDIUM-2: image body read in full before the size check | Streamed with a running total, cancelled past 12 MiB; `content-type` must be `image/*` |
| MEDIUM-3: the presentation gate protects the endpoint, while models stay public | Documented above and in the endpoint's comment (by design) |
| LOW-1: unpublished products in a presentation | Pieces whose product is not published are left out |
| LOW-2: no host allowlist for media fetches | Only the configured Bunny CDN host (`BUNNY_CDN_URL`) is fetched |
| LOW-3: partial lighting PATCH by a lapsed member; odd shapes skip the gate | Judged on the stored value merged with the change; a non-object `lighting` or non-string preset is a 400 |
| LOW-4: non-integer product ids | `Number.isSafeInteger` and a positive check; strings up to 15 digits |
| LOW-5: 60 s public cache on presentation answers | `public, max-age=0, must-revalidate` |

### ecc:react-reviewer (on 542e872)

| Finding | Fix |
| --- | --- |
| HIGH: no MembershipProvider above `PremiumEnter` on the web showroom route | Not reachable today: `canEnterShowroom()` is `false` in `ShowroomImmersive.web.tsx`, so web never renders `PremiumEnter`. Not changed, because adding the provider would put the entitlements client on `/showroom/[slug]` for nothing. If WebXR is ever enabled there, add `showroom/layout.tsx` with `MembershipProvider` as `spaces/layout.tsx` does |
| MEDIUM: `JSON.stringify` per frame in the three scene | Compares the memoized rig and theme colours by identity |
| MEDIUM: one BlurMask per piece; `planLight` rebuilt on every drag tick | One offscreen layer with one `Blur` for every shadow; `planLight` memoized |
| MEDIUM: an export that throws leaves the buttons disabled | `run` and the body read are caught; a failed device save shows its own message, not a server error |
| MEDIUM: unsaved-room fallback not caught, and missing for the Free room cap and an ended session | Wrapped in try/catch; the fallback also covers `limit` and `signed-out` |
| MEDIUM: `role="radio"` chips without the arrow-key pattern | Now toggle buttons (`aria-pressed`) in labelled groups, which is what they behave as; the hour buttons do nothing at the ends of the day |
| LOW: new direction array each render; effect returning a value | Passed through as is; effect body braced |
| LOW: iOS export left in the cache; every Android picker error read as a cancel | The cache file is deleted after the share sheet; only a cancel answers false |
| LOW: an empty presentation opened an empty room | Treated as not found |

## Not verified

Every test and device item is in [HANDOFF-TESTS.md](HANDOFF-TESTS.md), NOT VERIFIED (owner order). The export endpoints, gates and migration were not exercised over HTTP; only the renderers ran, from Node directly.
