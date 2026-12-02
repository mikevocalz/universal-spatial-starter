# Source provenance

| Item | Value |
| --- | --- |
| Source repository | https://github.com/mikevocalz/nyc-mon |
| Source commit | `b3e2446cf1e0cca71ca4365daee443455968ed37` (`main`, "feat(web): premium NYC-MON campaign site redesign (#8)") |
| Viro tarball | `vendor/reactvision-react-viro-3.3.0-moyo.3.tgz`, sha256 `eb086e3efb05e64937109465052e5130b8cadf80b63487b9560947149e1610e6`, npm pack of `mikevocalz/viro` `4f7d5f6a8698` with the Android renderer from `mikevocalz/virocore` `bf8bd21969b0` (merged as `c1ec37fe7ced`, Quest hand joints), the iOS ViroKit (device and arm64 simulator slices) from `1bf22d494aef`, and the visionOS ViroKit carried over from moyo.2 |
| nitro-canvas-in-Vision tarball | `vendor/nitro-canvas-in-Vision-0.0.2-rive.5-nitro-v1.0-7894142.tgz`, sha256 `3ac3538aa4502b56c7d72593ba7fb6bd79d375f3718a938bc9fd06a0c2a9b64b`, npm pack of the release staging of `mikevocalz/nitro-canvas-in-Vision-nitro-v1` `7894142b2a08` |
| License | MIT, `LICENSE` kept unchanged (copyright Gursel Cakar) |
| Third-party notices | `packages/ui/THIRD-PARTY-NOTICES.md` kept unchanged (NeonBlade attribution) |
| Spec | `docs/spec/` holds the v5 bundle: master prompt, roster, skills, subagents, full pack, Viro External playbook and archived v1–v4 packs |

The fork keeps the full NYC-MON git history. Do not publish it as a public template until the history has been audited for secrets and NYC-MON IP (pack §12, step 9).

## Baseline before extraction

Run on the source commit with Node 26.8.2 and pnpm 12.8.1, before anything was deleted:

| Command | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | pass |
| `pnpm typecheck` | pass, 14/14 tasks |
| `pnpm test` | pass, 11/11 tasks |

The root `package.json` declares Node `>=24.15.0 <26`. The baseline ran on 26.8.2, outside that range.

## Removed in the extraction

| Removed | Why |
| --- | --- |
| `apps/admin-vite`, `packages/{auth,content,core,payload,mcp-server}` | Auth, CMS and backend are out of scope. Only the old screens imported them. |
| Every Expo route under `apps/mobile/app` and every Next.js route under `apps/web/app/(site)` | Replaced by the five starter routes |
| `packages/app/features/*`, `apps/mobile/components`, `apps/web/components`, `apps/web/lib/waitlist*` | Implementations behind the old screens |
| `apps/mobile/src/navigation/split-view` | Only the old split route used it. Recover it from history for PR2 (StandardWorkspace). |
| District scene, district store, home copy, spatial audio in `packages/spatial` | NYC-MON world content. Orbit Lab replaces the scene. |
| `docs/` (canon, ADRs, briefs, design research), `.devin`, `tooling/site-qa`, `scripts/shoot-home.mjs` | NYC-MON planning and marketing-site tooling |

`docs/design/CONTRAST.md` and `docs/DESIGN_SYSTEM.md` were restored because the theme contrast test checks them against `packages/theme/contrast.ts`. W0 rewrote both for ATELIER.

## Removed in the IP cleanup

The NYC-MON logo, creature art, NYC photos, H-Lynk chrome, nav header and footer, signage, the city backgrounds and the `nyc-carousel` native module are gone from `packages/ui` and `packages/assets`. The app and web icons are a neutral orbit mark.

## Removed in the W0 law 11 pass

- The `District` tone presets are now `Preset` (`cobalt | amber | clay | azure`) in `packages/ui/preset`, with the `district` prop renamed `preset` and the NYC place names gone from comments, story copy and fixtures.
- `packages/theme` no longer exports `hlynk`, `led` or `hud`, or the device motion tokens that went with them. `concrete` is now `stone` and `signage` is now `mono`, with the same values.
- The `reserved-regions` native module's Android package is `dev.spatialstarter.reservedregions`, and its Swift compilation condition is `HAS_UIKIT_RESERVED_REGIONS`.

## Still carrying NYC-MON material

- The `@acme/*` package scope stays as it is for now (pack §11 puts the rename in a separate PR).
- The git history (581 commits from NYC-MON) is unchanged; see the note at the top of this file.

## Rive artwork

The four `.riv` files in `packages/assets/rive/` are new work authored in this repo with the Rive CLI 1.5.0, not taken from NYC-MON or any other file. Sources are plain RML in `packages/assets/rive-src/<name>/`; `pnpm rive:build` rebuilds them, and `packages/assets/rive-src/README.md` covers the details.

| File | Built from | Embedded assets |
| --- | --- | --- |
| `signal-studio.riv` | `rive-src/signal-studio/scene.rml` | none |
| `pulse-catch.riv` | `rive-src/pulse-catch/scene.rml` | Space Grotesk variable font (SIL OFL 1.1), from `packages/assets/fonts/` |
| `game-hud.riv` | `rive-src/game-hud/scene.rml` | Space Grotesk, as above |
| `game-controls.riv` | `rive-src/game-controls/scene.rml` | Space Grotesk, as above |

The OFL allows embedding the font in a document. None of the files carry scripts, so they are unsigned builds that the web runtime accepts as they are.
## ATELIER imagery

Every photograph below is original: generated on 2026-11-28 from text prompts written for ATELIER (templates in the asset pack's `catalog/build_catalog.py`), with no reference images and no third-party photography. The products are original designs. The source logs are the asset pack's `PROVENANCE-pilot.md` and `PROVENANCE-catalog.md`; this table copies their generator, model and source id for every image marked OK. Figma AI images are also in the Figma file "ATELIER pilot imagery" (https://www.figma.com/design/AwILfVadXDN4A9FnWRqAkH); ElevenLabs images are in the flow https://elevenlabs.io/app/flows/6JzlY7XuUxlrsqk3ED2p; ReactVision images are in the ReactVision team asset library.

Paths are under `packages/assets/`. `seed/media/` holds the originals for the W5 seed and the Bunny upload; nothing imports them, so no bundle carries them. `images/` is the bundled starter set, built by `node tooling/build-starter-images.mjs <pack>`.

### Not shipped

Six catalog images are marked "Check" in the pack's log and stay out of the repo until they are regenerated or approved: `arbor-extending-table-packshot` (leaf seam not visible), `atlas-task-chair-packshot` (base may have five spokes, not four), `brim-bar-stool-lifestyle` (one stool shown, not a pair), `dune-sofa-lifestyle` (extra coffee table cropped at the bottom edge), `grove-round-table-lifestyle` (base reads as a chunky pedestal, not three blades) and `sable-wardrobe-lifestyle` (door reeding hard to see). The pack's superseded and replaced first passes are not in the repo either.

### Processing

- Renditions: sharp 0.35.5 (resolved from Next.js), Lanczos3 resize, webp quality 80, plus a 16 px webp placeholder per image in `images/manifest.ts` and `images/manifest.native.ts`. Native ships the first width listed, web the last.
- Hero upscale: the three heroes are 1536 px wide in the pack. The 3072 px web renditions come from super-resolved masters: Real-ESRGAN x4plus (BSD-3), official weights from github.com/xinntao/Real-ESRGAN release v0.1.0 (`RealESRGAN_x4plus.pth`, sha256 `4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1`), run through spandrel 0.4.2 and torch 2.15.0 on MPS, tiled at 256 px with 16 px padding, 4x, then Lanczos down to 3072x1728. Each master is a 60% ESRGAN / 40% Lanczos blend (the Lanczos half resampled from the 1536 px original), because pure ESRGAN smoothed away the limewash and plaster texture; the ratio was checked against the files (a 0.6 weight reproduces each blend to a mean error of 0.4/255). Upscaled on the coordinator's machine at `/Volumes/QNX/tools/esrgan/upscale.py` plus the blend step; the 6 MB PNG masters stay outside the repo. `seed/media/heroes/<hero>-3072.webp` keeps each master as webp quality 92 for the W5 seed, and `node tooling/build-starter-images.mjs <pack> <masters dir>` builds the bundled 3072 rendition from the PNG. Native keeps the pack's 1536 px. Lanczos, ESRGAN and blend crops side by side: `docs/evidence/W1/hero-upscale/`.
- Halo floor lamp: its lifestyle scene is 4:5, not 3:2, as generated.

| Original (`seed/media/`) | Size | Source | Model | Source id | Bundled renditions (`images/`) |
| --- | --- | --- | --- | --- | --- |
| `heroes/home-hero.jpg` | 1536x864 | Figma AI | gpt-image-2.5-flare | node 1:18 | `images/heroes/home-hero-1536.webp`, `images/heroes/home-hero-3072.webp` (from the ESRGAN blend master, kept as `seed/media/heroes/home-hero-3072.webp`) |
| `heroes/collection-dining-hero.jpg` | 1536x864 | Figma AI | gpt-image-2.5-flare | node 1:6 | `images/heroes/collection-dining-hero-1536.webp`, `images/heroes/collection-dining-hero-3072.webp` (from the ESRGAN blend master, kept as `seed/media/heroes/collection-dining-hero-3072.webp`) |
| `heroes/showroom-hero.jpg` | 1536x864 | Figma AI | gpt-image-2.5-flare | node 1:7 | `images/heroes/showroom-hero-1536.webp`, `images/heroes/showroom-hero-3072.webp` (from the ESRGAN blend master, kept as `seed/media/heroes/showroom-hero-3072.webp`) |
| `products/arc-sofa-packshot.jpg` | 928x1152 | ReactVision Studio | gemini-3.1-flash-image | aa8af7fd-e258-46f2-aae7-d624d5455670 | `images/products/arc-sofa-packshot-928.webp` |
| `products/arc-sofa-lifestyle.jpg` | 1264x848 | ReactVision Studio | gemini-3.1-flash-image | 9b258fc6-d2ae-44c4-b6d7-072a268d03a4 | `images/products/arc-sofa-lifestyle-1264.webp` |
| `products/form-lounge-chair-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 1:4 | `images/products/form-lounge-chair-packshot-960.webp` |
| `products/form-lounge-chair-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 1:5 | `images/products/form-lounge-chair-lifestyle-1280.webp` |
| `products/solace-swivel-chair-packshot.jpg` | 928x1152 | ReactVision Studio | gemini-3.1-flash-image | 2f14c31e-eeb5-4794-8973-32bd872efc1b | `images/products/solace-swivel-chair-packshot-928.webp` |
| `products/solace-swivel-chair-lifestyle.jpg` | 1264x848 | ReactVision Studio | gemini-3.1-flash-image | 90bb7684-7bb4-4c65-827b-67d5519bc6b2 | `images/products/solace-swivel-chair-lifestyle-1264.webp` |
| `products/terra-dining-table-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 1:3 | `images/products/terra-dining-table-packshot-960.webp` |
| `products/terra-dining-table-lifestyle.jpg` | 1264x848 | ReactVision Studio | gemini-3.1-flash-image | bfdf4dbf-71f2-495b-b65f-89a61d3a82b6 | `images/products/terra-dining-table-lifestyle-1264.webp` |
| `products/drift-daybed-packshot.jpg` | 928x1152 | ReactVision Studio | gemini-3.1-flash-image | 27bb0461-9672-4121-ac6d-3816b6f864e1 | `images/products/drift-daybed-packshot-928.webp` |
| `products/drift-daybed-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 1:2 | `images/products/drift-daybed-lifestyle-1280.webp` |
| `products/halo-floor-lamp-packshot.jpg` | 928x1152 | ReactVision Studio | gemini-3.1-flash-image | 0b3420bf-5dc5-4316-9e79-fa2186455d09 | `images/products/halo-floor-lamp-packshot-928.webp` |
| `products/halo-floor-lamp-lifestyle.jpg` | 928x1152 | ReactVision Studio | gemini-3.1-flash-image | 8c162a6f-3484-4b12-a3db-289b693a4e69 | `images/products/halo-floor-lamp-lifestyle-928.webp` |
| `swatches/ivory-boucle.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/ivory-boucle-1024.webp`, `images/swatches/ivory-boucle-512.webp` |
| `swatches/oatmeal-linen.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/oatmeal-linen-1024.webp`, `images/swatches/oatmeal-linen-512.webp` |
| `swatches/sage-wool.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/sage-wool-1024.webp`, `images/swatches/sage-wool-512.webp` |
| `swatches/charcoal-felt.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/charcoal-felt-1024.webp`, `images/swatches/charcoal-felt-512.webp` |
| `swatches/terracotta-velvet.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/terracotta-velvet-1024.webp`, `images/swatches/terracotta-velvet-512.webp` |
| `swatches/cognac-leather.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/cognac-leather-1024.webp`, `images/swatches/cognac-leather-512.webp` |
| `swatches/espresso-leather.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/espresso-leather-1024.webp`, `images/swatches/espresso-leather-512.webp` |
| `swatches/natural-oak.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/natural-oak-1024.webp`, `images/swatches/natural-oak-512.webp` |
| `swatches/walnut.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/walnut-1024.webp`, `images/swatches/walnut-512.webp` |
| `swatches/travertine.jpg` | 1024x1024 | Figma AI | gpt-image-2.5-flare | one of nodes 1:8 to 1:17 (the pack logs the range, not each node) | `images/swatches/travertine-1024.webp`, `images/swatches/travertine-512.webp` |
| `products/arbor-extending-table-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation S4jpILrrP3B4CnYCWAvU | none: seed only |
| `products/atlas-task-chair-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:52 | none: seed only |
| `products/atoll-outdoor-sofa-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:45 | none: seed only |
| `products/atoll-outdoor-sofa-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:41 | none: seed only |
| `products/basalt-fire-table-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation qiwnqdw3nXPjNN3vJt2K | none: seed only |
| `products/basalt-fire-table-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation YJ2Z1qv7b7B3JVMA1V6T | none: seed only |
| `products/beacon-floor-lamp-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 6UXjkqb52DvqKFkIVgIt | none: seed only |
| `products/beacon-floor-lamp-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 6JMrgU5LBVUWsdwCY84c | none: seed only |
| `products/bower-bedroom-bench-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:20 | none: seed only |
| `products/bower-bedroom-bench-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:16 | none: seed only |
| `products/brim-bar-stool-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:39 | none: seed only |
| `products/cairn-nightstand-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation kiPgcSdgIF600pPh4WOY | none: seed only |
| `products/cairn-nightstand-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation WAaREcPUAIDjHjAadYyv | none: seed only |
| `products/canto-dining-chair-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:12 | none: seed only |
| `products/canto-dining-chair-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:8 | none: seed only |
| `products/cove-loveseat-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:29 | none: seed only |
| `products/cove-loveseat-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:24 | none: seed only |
| `products/dune-sofa-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:17 | none: seed only |
| `products/ember-table-lamp-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation SaWhQ3U8YxP0W1BugrX7 | none: seed only |
| `products/ember-table-lamp-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation R1YGzxocVXxo1I9eby2v | none: seed only |
| `products/fathom-tallboy-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:28 | none: seed only |
| `products/fathom-tallboy-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:25 | none: seed only |
| `products/folio-cabinet-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation oYEvgQViJNrlaOJSnzPE | none: seed only |
| `products/folio-cabinet-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation RNzr3ytV9Bs7WjB120Sg | none: seed only |
| `products/grove-round-table-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:33 | none: seed only |
| `products/harbor-sectional-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:38 | none: seed only |
| `products/harbor-sectional-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:34 | none: seed only |
| `products/hearth-bed-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation VAONTcsiNwkEvzLm5UCO | none: seed only |
| `products/hearth-bed-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation K1WKN7E6eZykNUoTEpO8 | none: seed only |
| `products/keel-dining-bench-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:19 | none: seed only |
| `products/keel-dining-bench-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:15 | none: seed only |
| `products/kiln-wall-sconce-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:14 | none: seed only |
| `products/kiln-wall-sconce-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:10 | none: seed only |
| `products/lantern-portable-lamp-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:30 | none: seed only |
| `products/lantern-portable-lamp-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:26 | none: seed only |
| `products/ledger-shelving-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation gvCoazDflnacjwQKYq3I | none: seed only |
| `products/ledger-shelving-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:56 | none: seed only |
| `products/linea-writing-desk-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:44 | none: seed only |
| `products/linea-writing-desk-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:40 | none: seed only |
| `products/loom-ottoman-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:51 | none: seed only |
| `products/loom-ottoman-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:47 | none: seed only |
| `products/lune-upholstered-bed-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation h4nCkzJtbF7VZrQdAoM5 | none: seed only |
| `products/lune-upholstered-bed-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation Rz79f23ZBxTGzLaczz1r | none: seed only |
| `products/mesa-coffee-table-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:5 | none: seed only |
| `products/mesa-coffee-table-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 5:2 | none: seed only |
| `products/nave-sideboard-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation LRDESg9GdRMIeyk4KUVp | none: seed only |
| `products/nave-sideboard-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:23 | none: seed only |
| `products/orb-pendant-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation X7bIFLGKO6rYMfvlFEdl | none: seed only |
| `products/orb-pendant-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 3:2 | none: seed only |
| `products/perch-stool-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 2HpGaLOXxTIEAIEsYTMN | none: seed only |
| `products/perch-stool-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation CrGEHS5B3WwJNqI3gQ8x | none: seed only |
| `products/pier-outdoor-chair-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation hfcMz120LfA7ape4zyAH | none: seed only |
| `products/pier-outdoor-chair-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation LkXtQXcwZQSLLwt4kbNr | none: seed only |
| `products/pillar-console-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:59 | none: seed only |
| `products/pillar-console-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:55 | none: seed only |
| `products/quarry-side-table-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:13 | none: seed only |
| `products/quarry-side-table-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:9 | none: seed only |
| `products/reed-bookcase-lifestyle.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation rO8V2MU5CgxUr5sVzLZd | none: seed only |
| `products/reed-bookcase-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 4Nzpon8JZruekOQEQTD8 | none: seed only |
| `products/ridge-armchair-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:46 | none: seed only |
| `products/ridge-armchair-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:42 | none: seed only |
| `products/sable-wardrobe-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:7 | none: seed only |
| `products/shore-lounge-chair-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:53 | none: seed only |
| `products/shore-lounge-chair-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:49 | none: seed only |
| `products/sill-counter-stool-lifestyle.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:54 | none: seed only |
| `products/sill-counter-stool-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:50 | none: seed only |
| `products/slate-desk-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation 2IIBwLQUUnDjIi3aS9UU | none: seed only |
| `products/slate-desk-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:31 | none: seed only |
| `products/sol-sun-lounger-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation L0qe2LL7dNvlOIauUTVN | none: seed only |
| `products/sol-sun-lounger-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 8ng2onoyxesyF8Sxxbc8 | none: seed only |
| `products/strata-media-unit-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation SccJ7wDDt0xCjTUNJHxH | none: seed only |
| `products/strata-media-unit-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation rLrmSapNVAVStHZsrjeC | none: seed only |
| `products/strata-media-unit-wide.jpg` | 1280x720 | ElevenLabs | gpt-image-2.5-sunburst | generation 0E99ysiFKI5pIiagH1pr | none: seed only |
| `products/terrace-dining-table-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation xxQtzulzqPNImunk8F2B | none: seed only |
| `products/terrace-dining-table-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:57 | none: seed only |
| `products/tide-bench-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation Q4IY7YActaRS1bpwogrj | none: seed only |
| `products/tide-bench-packshot.jpg` | 832x1040 | ElevenLabs | gpt-image-2.5-sunburst | generation 50PTjGUtTwA2WY13Uiko | none: seed only |
| `products/trio-chandelier-lifestyle.jpg` | 1536x1024 | ElevenLabs | gpt-image-2.5-sunburst | generation 2xcgSRUdV4zi1QqZkgf4 | none: seed only |
| `products/trio-chandelier-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:32 | none: seed only |
| `products/vale-accent-chair-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:4 | none: seed only |
| `products/vale-accent-chair-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 2:2 | none: seed only |
| `products/weft-dresser-lifestyle.jpg` | 1536x1024 | Figma AI | gpt-image-2.5-flare | node 2:3 | none: seed only |
| `products/weft-dresser-packshot.jpg` | 1024x1280 | Figma AI | gpt-image-2.5-flare | node 4:2 | none: seed only |

## Plainsawn motif

The files in `packages/assets/motif/` are new work authored for ATELIER in the UI pass W6 (2026-12-02), not taken from any image or pack. The geometry comes from a seeded p5.js 1.7.0 sketch written for this repo and run headless outside it, from the Anthropic `algorithmic-art` skill's template (`skills/anthropic/algorithmic-art`); no p5 runtime ships. Seeds, parameters and method: `docs/design/ui-pass/MOTIF.md`. `node tooling/build-motif.mjs` paints the PNGs from the masters with sharp (from `apps/web`) and the theme tokens.

| File (`packages/assets/`) | Size | Built from | Colour |
| --- | --- | --- | --- |
| `motif/plainsawn-empty.svg` | 640x400 viewBox | seed 1903, cut `flat` | master, `currentColor` |
| `motif/plainsawn-empty-light.png` | 1280x800 | `plainsawn-empty.svg` | `structure` role, light |
| `motif/plainsawn-empty-dark.png` | 1280x800 | `plainsawn-empty.svg` | `structure` role, dark |
| `motif/plainsawn-not-found.svg` | 1280x720 viewBox | seed 2711, cut `knot` | master, `currentColor` |
| `motif/plainsawn-not-found-light.png` | 2560x1440 | `plainsawn-not-found.svg` | `structure` role, light |
| `motif/plainsawn-not-found-dark.png` | 2560x1440 | `plainsawn-not-found.svg` | `structure` role, dark |
| `motif/plainsawn-divider.svg` | 1440x40 viewBox | seed 4417, cut `rift` | master, `currentColor` |
| `motif/plainsawn-divider-light.png` | 2880x80 | `plainsawn-divider.svg` | `structure` role, light |
| `motif/plainsawn-divider-dark.png` | 2880x80 | `plainsawn-divider.svg` | `structure` role, dark |
| `motif/plainsawn-studio-plus.svg` | 800x500 viewBox | seed 3109, cut `flat` | master, `currentColor` |
| `motif/plainsawn-studio-plus-light.png` | 1600x1000 | `plainsawn-studio-plus.svg` | `structure` role, light |
| `motif/plainsawn-studio-plus-dark.png` | 1600x1000 | `plainsawn-studio-plus.svg` | `structure` role, dark |
| `motif/plainsawn-sign-in.svg` | 1440x900 viewBox | seed 5501, cut `flat` | master, `currentColor` |
| `motif/plainsawn-sign-in-light.png` | 2880x1800 | `plainsawn-sign-in.svg` | `structure` role, light |
| `motif/plainsawn-sign-in-dark.png` | 2880x1800 | `plainsawn-sign-in.svg` | `structure` role, dark |

## Fonts

| File (`packages/assets/fonts/`) | Source | Licence | sha256 |
| --- | --- | --- | --- |
| `Archivo-Variable.ttf`, `.woff2` | `ofl/archivo/Archivo[wdth,wght].ttf` in https://github.com/google/fonts at commit `6c70c829f09ea345d3590406693220ea35c6553f` (2021-02-04), Omnibus-Type's Archivo | SIL OFL 1.1, `OFL-archivo.txt` | ttf `3ac64452…0d6b`, woff2 `fd6aeacd…db96` |
| `ArchivoExpanded-Variable.ttf`, `.woff2` | Same source file | SIL OFL 1.1 | ttf `60a54e4c…58aa`, woff2 `df73f25c…dfee` |
| `SpaceGrotesk-Variable.ttf`, `.woff2` | Kept only because the Rive scenes embed it (`packages/assets/rive-src`); no app loads it since W1 | SIL OFL 1.1, `OFL-spacegrotesk.txt` | unchanged |

`tooling/cut-archivo.py` makes both Archivo faces with fontTools: a Latin subset, then the width axis pinned at 100 ("Archivo") or 125 ("Archivo Expanded"), keeping the weight axis. The output is byte-for-byte reproducible (`recalcTimestamp=False`). Pinning width is a modification under the OFL; Archivo's licence declares no Reserved Font Name (`OFL-archivo.txt`, first line), so the faces may keep the Archivo name. Archivo Black was removed in W1.
