# W5 inventory: schema, editable pages and the 3D model path

Scope decided in `DECISIONS.md`. Commerce schema waits for Medusa (D1).

## Collections and globals added

| Slug | File | Holds | Access (rows in `access-matrix.test.ts`) |
| --- | --- | --- | --- |
| `pages` | `packages/payload/src/collections/Pages.ts` | Title, slug, surface (web, app, both), hero (none, high, medium, low), `layout` blocks, SEO; drafts with autosave, scheduled publish, 50 versions | Read: staff all, others published. Version history: staff only. Write: admin, merchandiser. Delete: admin |
| `products` | `collections/Products.ts` | Product content keyed by `handle`; `medusaId`; dimensions, gallery, materials, 3D model, AR placement, material mappings, the scale check, blocks, SEO; drafts | Same as pages, version history included; `medusaId` admin-only |
| `materials` | `collections/Materials.ts` | Name, key, family, swatch, care. Seeded: the ten swatch materials plus teak and outdoor weave | Read: anyone. Write: admin, merchandiser, designer. Delete: admin |
| `spatial-models` | `collections/SpatialModels.ts` | One GLB: status (in review, approved), scale, position, rotation, material slots, clips, bounds in mm, triangles, credit, staff-only notes | Read: staff all, others approved. Write: admin, merchandiser, designer; `status` admin and merchandiser only (D11). Delete: admin, merchandiser |
| `payload-jobs` | Payload, from `schedulePublish` | Scheduled publish jobs | Closed to REST |
| `media.starterAsset` | `collections/Media.ts` | The bundled photograph a record stands for (D6). Media now accepts JPEG, PNG, WebP and AVIF only, up to 20 MB | Field of `media` |

The SEO plugin (`@payloadcms/plugin-seo` 4.0.0-beta.12) adds a `meta` group to pages and products. Migration: `src/migrations/20261129_191019_storefront_content.ts`, generated on top of W4c's two-factor snapshot; its `down()` is written by hand because the generated one dropped every table, and `content.integration.test.ts` rolls it down and up on Postgres.

## Ported from NYC-MON (read-only source `~/nyc-mon`, `718994d8`)

| NYC-MON | ATELIER | Change |
| --- | --- | --- |
| `collections/MonModels.ts` | `collections/SpatialModels.ts` | Species select dropped (law 11) for a title; animation roles dropped (furniture has none); material slots, bounds and triangles added; `beforeDelete` Bunny hook added, as Media has, so a delete removes the file even when the request narrows `select` |
| `collections/monModelFile.ts` | `models/modelFile.ts` | Renamed; chunk size and cap come from `storage/stagedUpload.ts` |
| `collections/glb.ts` (`readGlb`) | `models/glb.ts` | Same container and Viro checks; reads material names, the world bounding box on three axes in mm and the triangle count; adds `scaleMismatches` (2% rule) |
| `admin/console/endpoints/models.ts` | `models/endpoints.ts` | Mounted on the collection (`/payload-api/spatial-models/uploads`); roles are `MODEL_EDITORS`; the NYC-MON email allowlist is not ported (law 11) |
| `admin/console/views/modelUpload.ts` | `models/modelUpload.ts` | Target `{ title }` replaces `{ speciesId }` |
| `admin/console/__tests__/modelUpload.test.ts` | `models/modelUpload.test.ts` | vitest to `node:test`; same 14 cases; passes |

Not ported: `ModelsClient.tsx`, `stores/models.ts`, `Redirects#CollectionRedirect`, `MonModelViewer.tsx` and its framing helpers (D7), `site-content/preview.ts`, `site-content/media-usage.ts`.

## Web and app

| Surface | File | Reads |
| --- | --- | --- |
| Shop tab, web `/shop` and app `(tabs)/shop` | `packages/app/screens/roots/ShopScreen.tsx` | `GET /payload-api/pages?where[slug][equals]=home&depth=2` |
| Product page, web `/products/[slug]` and app `products/[slug]` | `packages/app/screens/roots/ProductScreen.tsx` | `GET /payload-api/products?where[handle][equals]=…&depth=2` |
| Section renderers | `packages/app/content/PageSections.tsx` | The typed sections from `content/model.ts` |
| 3D model | `packages/spatial/ProductModelScene.tsx`, `ProductModelStage.{web,native}.tsx` | `Viro3DObject` (GLB) on the Viro Web Renderer and on phones; lazy-loaded by `content/ModelStage.tsx` |

`/products/[slug]` is live in the navigation registry. The seed (`pnpm --filter @acme/payload seed:content`) loads 24 photographs, 12 materials, 50 products (the six lead products published with their bundled photographs; the other 44 published with their originals when Bunny is configured, drafts otherwise) and the home page: hero, the B1 bento, the six-piece product rail and the delivery call to action, with the copy from `packages/app/storefront/copy/home.ts`.

## Verification

| Claim | Evidence | Status |
| --- | --- | --- |
| A merchandiser reorders the home bento as a draft, visitors still see the old order, publishing shows the new order to the web and app models | `content.integration.test.ts`, "lets a merchandiser reorder the bento as a draft, then publish it", through the same handler `apps/web` mounts | PASS |
| A broken bento (two dominant modules) is refused with the register's sentence; customers and visitors cannot edit pages | same file, "refuses a bento that breaks the register…" | PASS |
| A model uploaded by a designer starts in review and is hidden from customers; approval shows it; a replacement file gets a fresh URL, goes back to review, keeps scale and credit, and the old file leaves Bunny; a second approval shows the new URL | same file, "shows a product model only once it is approved…" (Bunny replaced at the fetch boundary) | PASS |
| Security review of 76fdcb6: anonymous and customer reads of `pages/versions` and `products/versions` answer 403 and staff read them; GraphQL is not mounted; SVG and HTML uploads to `media` are refused; a designer cannot approve a model and a designer's replacement goes back to review; block links refuse `//host` and `/\host`; the replaced Bunny file is deleted after the replacement commits | `content.integration.test.ts`, `access-matrix.test.ts`, `blocks/links.test.ts`, `content/model.test.ts` | PASS |
| Material mappings must name a slot the model has; the scale check reads the model against the declared size | same test | PASS |
| The seed is idempotent | "seeds once: a second run creates nothing" | PASS |
| The migration rolls down and up | "rolls the W5 migration down and up again" | PASS |
| `modelUpload.test.ts` ported and green | `models/modelUpload.test.ts`, 14 tests | PASS |
| Access matrix covers every collection and role | `access-matrix.test.ts` lists every slug in the built config | PASS |
| The app's typed model matches the web's for the same document | `packages/app/content/model.test.ts` | PASS |
| Web build output | `/shop` static, `/products/[slug]` partial prerender with the 50 seed handles (gate log) | PASS |
| Bundle budgets | `/shop` first-load JS grew 16,898 B gzip (the page renderers, BentoGrid, Photo and the bundled-photo manifest replace the empty state); `/products/[slug]` is new at 211,448 B; `/immersive` +128 B from the size presets in the shared chunk. The Viro model stage loads only when a screen has an approved model. Budgets re-measured in `docs/perf/budgets.json` | PASS after re-measure |
| Rendering on web in a browser, on iOS and on Android | `DEVICES.md` | NOT VERIFIED |
| Bunny, Neon | No zone, no Neon branch in this lane | NOT VERIFIED |

## Follow-ups (cut from W5, not built)

The lead cut everything outside W5's done-when list. Each item is left for a named lane.

| Item | Why it matters | Owner |
| --- | --- | --- |
| The 3D model console page in `admin-vite`: list filtered by missing, in review and approved; drop zone with the browser header check; live preview before saving; confirmed destructive actions; stock views redirected (D7) | Large files: the stock edit view uploads in one request, so a model over 4.5 MB fails on Vercel until the console uses the staged endpoints | Next admin lane |
| A "3D model" panel on the product edit screen with preview and swap, and a poster frame captured into the gallery | Today the panel is the relationship field and the scale check text | Same lane |
| The viewer previewing a material mapping's swatch live | Mappings save and validate; nothing draws them yet | W7 configurator |
| Header, Footer, Navigation (feeding the registry), Brand, Storefront settings, Studio+ plans and App onboarding globals | Rail labels, drawer entries and bag, checkout and empty-state copy are still code | W6 or Medusa M5 (storefront copy), a content lane (globals) |
| The template's Archive, Banner, Carousel, Form and Three-item grid blocks; ATELIER's Editorial hero, Collection feature, Material story, Lookbook with hotspots, Showroom teaser, Consultation call to action, Studio+ plans, Store locator, FAQ | Merchants can build the home page today, not every page in the spec | Content lane |
| `@payloadcms/plugin-form-builder` with Lexical, the contact form page | Needs a rich-text editor in the admin import map and spam controls | Content lane |
| The `/[slug]` route for other pages, and the seed pages about, collections, Studio+, consultations, delivery and returns, care guides, contact, privacy, terms | Only `home` is routed; legal pages need reviewed copy | Content lane |
| Collections (seasonal and designer) and Designers collections | Products carry the collection as text | Medusa M1 (with categories) |
| Live preview (`@payloadcms/live-preview-react`) and NYC-MON's signed preview endpoints for the split admin and the app | Drafts are checked by staff reading `?draft=true` | Admin lane |
| `site-content/media-usage.ts`: media in use cannot be deleted or silently replaced | A merchandiser can delete a photograph a page uses | Content lane |
| Tag revalidation through a signed endpoint on the web host, then server-rendered reads with `use cache` for SEO metadata (D4) | Product page titles come from the seed catalog, not the CMS `meta` fields | Hosting lane |
| A blur preview for CDN photographs (they borrow the travertine tile's) | Bunny-only photos fade in from a neutral tone | Content lane |
| GLBs for the six lead products (PR0 DECISIONS row 10) | No model exists in the asset pack; the storefront shows none until one is approved | W7 |
| `media.visibility` so customers read only photographs a published document uses, and a private staging zone for unreleased photography (DECISIONS D12) | Today a list call shows every photograph's CDN URL | Content lane |
| A Bunny sweep: `_staging/` folders past the token's hour, and collection files no row names (DECISIONS D13) | A rolled-back upload leaves its new file on Bunny | Hosting lane |
| A jobs runner for scheduled publish (`jobs.autoRun` or a cron hitting the jobs endpoint) | `schedulePublish` queues jobs, and nothing runs them yet | Hosting lane |
| Medusa service account for `medusaId` and the product sync (Prompt 3, M1) | Only `admin` writes `medusaId` today | Medusa M1 |
