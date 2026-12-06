# Seed catalog, products and variant media

**Start here for any catalog work.** This page is the implementation and operations guide for the ATELIER reference catalog and for adapting a fresh Universal Spatial Starter deployment to a different business. It is not evidence of a production upload. Use the linked manifests for exact asset identities and live provider readbacks for actual release status.

## 1. Scope and ownership

| System | Owns | Does not own |
| --- | --- | --- |
| Asset seed | Demo product definitions, stable SKU suffixes, original photographs, generated previews and provenance | Live stock, orders, payment credentials |
| Medusa | Commerce products, option values, variants, pricing, stock, cart and order records in the default Medusa-first deployment | CMS copy, page blocks, authored gallery and 3D material mapping |
| Payload | Editorial descriptions, categories, collections, images, material library, page content, spatial models and read-only copies of Medusa option/variant IDs | Independent commerce inventory or price authority |
| Square | Seller catalog and POS data, governed by the approved domain ownership profile | A second competing authority or automatic overwrite of a merchant catalog |
| Bunny | Media object storage and CDN delivery | SKU identity, pricing or inventory |

Use separate Payload and Medusa databases per business. Configure the correct business, provider account, location and environment before any write. The reference demo is not a migration to run against another merchant. See [Business profiles](BUSINESS-PROFILES.md), [Backend](BACKEND.md), [merchant guide](MERCHANT-GUIDE.md), and [Square adaptation](integrations/SQUARE-BUSINESS-CONNECTOR.md). Square-first/hybrid runtime ownership remains subject to its own implementation and acceptance gates.

## 2. File map and source of truth

| Path (repository root) | Purpose |
| --- | --- |
| `packages/assets/seed/products.json` | Canonical ATELIER demo product records |
| `packages/assets/seed/catalog.ts` | Generated typed projection for app/CMS consumers; do not edit independently |
| `packages/assets/seed/lighting-material-overrides.json` | Reviewed physical material corrections reapplied during asset-pack regeneration |
| `packages/assets/seed/media/products/` | Original packshots and lifestyle photographs |
| `packages/assets/seed/media/swatches/` | Source material images, separate from product variant photography |
| `packages/assets/images/` | Generated bundled app/web image renditions and manifests |
| `packages/assets/seed/variant-media/manifest.json` | SKU media descriptors, SHA-256, dimensions, provenance, review state and blocked asset records |
| `packages/assets/seed/variant-media/products/`, `swatches/`, `blocked/` | Checked-in actual JPEG files |
| `docs/integrations/atelier-generated-media-manifest.json` | Generated-preview provenance ledger |
| `docs/integrations/atelier-variant-media-coverage.json` | Exact coverage/state per furniture SKU |
| `tooling/seed.mjs` | Read-only seed validation by default, optional Payload content load |
| `tooling/build-starter-images.mjs` | Asset-pack import and typed catalog/bundled image regeneration |
| `apps/medusa/src/scripts/seed.ts`, `seed-catalog.ts`, `seed-samples.ts` (same directory) | Store, furniture and sample commerce seeding |
| `packages/payload/src/seed/content.ts` | Content seed; attaches to existing synced product records by handle by default |
| `apps/medusa/src/payload-sync.ts` | Existing Medusa → Payload synchronization |
| `tooling/variant-media/` | Media validation, publication batch selection, Square upload and Medusa link tools |
| `packages/payload/src/seed/variant-media-cli.mjs` | Existing Payload/Bunny publication path |

Original image and model provenance is recorded in [SOURCE_PROVENANCE.md](SOURCE_PROVENANCE.md). Preserve original asset licenses, identities and hashes. Generated previews are not original supplier photography or proof of manufacture.

## 3. Product schema and SKU rules

| Field | Meaning |
| --- | --- |
| `slug` | Unique lowercase kebab-case handle; stable SKU prefix and route key |
| `title` | Customer-facing product title |
| `category` | Reference catalog uses living, dining, bedroom, office, lighting, outdoor |
| `collection` | Editorial grouping |
| `currency` | USD in this reference seed |
| `priceFromUSDCents` | Positive integer minor units; the current seed assigns the same price to each variant of a product |
| `dimensionsMm` | Positive width, depth, height in millimeters; preserve real scale |
| `materialOptions` | Legacy material keys used to derive stable SKU suffixes and the original sample set |
| `materialOptionOverrides` | Optional per-product mapping from legacy key to physical option value; never changes SKU |
| `designNote` | Product construction, material and appearance reference |
| `gallery` | Relative original image paths under `seed/media/`, at least one available per product |
| `status` | `draft` in source; runtime publication is a separate operation |

Example: `orb-pendant-ivory-boucle` is an existing stable SKU, but its physical material is `opal-glass` and its display label is Opal glass. Do not infer physical material from SKU text. Existing product, variant, option and provider IDs must survive reconciliation. Fresh Medusa seeds use corrected option values while retaining legacy SKU keys. Payload fresh content resolves physical keys and does not attach a wrong fabric/stone relation when the corrected key is absent. Existing authored material relationships, gallery tags and spatial mappings still need scoped reconciliation; do not rename global fabric or stone materials shared by other products.

Sample SKUs use `sample-<legacy-material-key>`; the ten original samples remain independent of the lighting overrides. No automatic addition of glass or ceramic sample SKUs.

## 4. Complete reference inventory

50 products / 119 furniture variants plus one material-sample product / ten sample variants = **51 commerce products and 129 unique SKUs**. Counts are derived from the committed seed, not from a deployment.

| Category | Products | Variants |
| --- | ---: | ---: |
| bedroom | 7 | 17 |
| dining | 8 | 20 |
| lighting | 7 | 10 |
| living | 16 | 48 |
| office | 6 | 15 |
| outdoor | 6 | 9 |
| Material samples | 1 | 10 |

| Product | Stable handle | Category | Seed price (USD) | SKU suffixes; override shown where applicable |
| --- | --- | --- | ---: | --- |
| Arc Modular Sofa | `arc-sofa` | living | $3495.00 | `ivory-boucle`, `oatmeal-linen`, `sage-wool`, `charcoal-felt`, `terracotta-velvet` |
| Form Lounge Chair | `form-lounge-chair` | living | $1895.00 | `cognac-leather`, `espresso-leather`, `ivory-boucle` |
| Solace Swivel Chair | `solace-swivel-chair` | living | $1295.00 | `ivory-boucle`, `oatmeal-linen`, `sage-wool`, `terracotta-velvet` |
| Terra Dining Table | `terra-dining-table` | dining | $2695.00 | `travertine`, `walnut`, `natural-oak` |
| Drift Daybed | `drift-daybed` | living | $2195.00 | `cognac-leather`, `espresso-leather`, `oatmeal-linen` |
| Halo Floor Lamp | `halo-floor-lamp` | lighting | $695.00 | `travertine` |
| Mesa Coffee Table | `mesa-coffee-table` | living | $1895.00 | `travertine`, `walnut`, `natural-oak` |
| Quarry Side Table | `quarry-side-table` | living | $695.00 | `travertine`, `walnut` |
| Dune Three-Seat Sofa | `dune-sofa` | living | $4295.00 | `oatmeal-linen`, `ivory-boucle`, `sage-wool`, `charcoal-felt` |
| Cove Loveseat | `cove-loveseat` | living | $2895.00 | `sage-wool`, `ivory-boucle`, `terracotta-velvet` |
| Harbor Sectional | `harbor-sectional` | living | $6895.00 | `charcoal-felt`, `oatmeal-linen`, `ivory-boucle` |
| Ridge Armchair | `ridge-armchair` | living | $2195.00 | `espresso-leather`, `cognac-leather`, `oatmeal-linen` |
| Loom Ottoman | `loom-ottoman` | living | $795.00 | `terracotta-velvet`, `ivory-boucle`, `sage-wool` |
| Pillar Console | `pillar-console` | living | $2495.00 | `travertine`, `walnut` |
| Strata Media Unit | `strata-media-unit` | living | $3295.00 | `walnut`, `natural-oak` |
| Reed Bookcase | `reed-bookcase` | living | $2795.00 | `natural-oak`, `walnut` |
| Tide Bench | `tide-bench` | living | $1295.00 | `walnut`, `natural-oak`, `cognac-leather` |
| Vale Accent Chair | `vale-accent-chair` | living | $1595.00 | `ivory-boucle`, `sage-wool`, `terracotta-velvet` |
| Canto Dining Chair | `canto-dining-chair` | dining | $695.00 | `ivory-boucle`, `oatmeal-linen`, `cognac-leather` |
| Keel Dining Bench | `keel-dining-bench` | dining | $1195.00 | `natural-oak`, `walnut`, `oatmeal-linen` |
| Nave Sideboard | `nave-sideboard` | dining | $3595.00 | `natural-oak`, `walnut` |
| Grove Round Dining Table | `grove-round-table` | dining | $2495.00 | `natural-oak`, `walnut` |
| Brim Bar Stool | `brim-bar-stool` | dining | $595.00 | `cognac-leather`, `espresso-leather`, `ivory-boucle` |
| Sill Counter Stool | `sill-counter-stool` | dining | $495.00 | `natural-oak`, `walnut` |
| Arbor Extending Table | `arbor-extending-table` | dining | $3895.00 | `walnut`, `natural-oak` |
| Hearth Bed | `hearth-bed` | bedroom | $3495.00 | `walnut`, `natural-oak` |
| Lune Upholstered Bed | `lune-upholstered-bed` | bedroom | $3195.00 | `ivory-boucle`, `oatmeal-linen`, `sage-wool` |
| Cairn Nightstand | `cairn-nightstand` | bedroom | $895.00 | `travertine`, `walnut`, `natural-oak` |
| Weft Dresser | `weft-dresser` | bedroom | $2995.00 | `natural-oak`, `walnut` |
| Sable Wardrobe | `sable-wardrobe` | bedroom | $4595.00 | `walnut`, `natural-oak` |
| Bower Bedroom Bench | `bower-bedroom-bench` | bedroom | $995.00 | `oatmeal-linen`, `ivory-boucle`, `sage-wool` |
| Fathom Tallboy | `fathom-tallboy` | bedroom | $2695.00 | `walnut`, `natural-oak` |
| Slate Desk | `slate-desk` | office | $2495.00 | `walnut`, `natural-oak` |
| Linea Writing Desk | `linea-writing-desk` | office | $1795.00 | `natural-oak`, `walnut`, `cognac-leather` |
| Atlas Task Chair | `atlas-task-chair` | office | $1295.00 | `cognac-leather`, `espresso-leather`, `charcoal-felt` |
| Ledger Shelving | `ledger-shelving` | office | $2195.00 | `natural-oak`, `walnut` |
| Folio Cabinet | `folio-cabinet` | office | $1895.00 | `walnut`, `natural-oak` |
| Perch Stool | `perch-stool` | office | $395.00 | `sage-wool`, `terracotta-velvet`, `ivory-boucle` |
| Ember Table Lamp | `ember-table-lamp` | lighting | $395.00 | `travertine`, `walnut` |
| Orb Pendant | `orb-pendant` | lighting | $595.00 | `ivory-boucle` → opal-glass |
| Kiln Wall Sconce | `kiln-wall-sconce` | lighting | $295.00 | `travertine` → unglazed-ceramic |
| Beacon Reading Floor Lamp | `beacon-floor-lamp` | lighting | $895.00 | `walnut`, `natural-oak` |
| Lantern Portable Lamp | `lantern-portable-lamp` | lighting | $195.00 | `walnut`, `natural-oak` |
| Trio Chandelier | `trio-chandelier` | lighting | $1895.00 | `ivory-boucle` → opal-glass |
| Atoll Outdoor Sofa | `atoll-outdoor-sofa` | outdoor | $3895.00 | `oatmeal-linen`, `charcoal-felt` |
| Shore Outdoor Lounge Chair | `shore-lounge-chair` | outdoor | $1695.00 | `oatmeal-linen`, `charcoal-felt` |
| Terrace Outdoor Dining Table | `terrace-dining-table` | outdoor | $3295.00 | `travertine` |
| Pier Outdoor Dining Chair | `pier-outdoor-chair` | outdoor | $595.00 | `oatmeal-linen` |
| Sol Sun Lounger | `sol-sun-lounger` | outdoor | $1995.00 | `oatmeal-linen`, `charcoal-felt` |
| Basalt Fire Table | `basalt-fire-table` | outdoor | $2795.00 | `travertine` |

Ten sample variants ($5.00 each): `sample-charcoal-felt`, `sample-cognac-leather`, `sample-espresso-leather`, `sample-ivory-boucle`, `sample-natural-oak`, `sample-oatmeal-linen`, `sample-sage-wool`, `sample-terracotta-velvet`, `sample-travertine`, `sample-walnut`.

## 5. Fresh setup, in order

Use [Getting started](GETTING_STARTED.md), [Environments](ENVIRONMENT.md), [Deployment](DEPLOYMENT.md) and the environment templates. Commands below are for a new, isolated ATELIER development environment, not an existing production seller. The Medusa store seed creates demo inventory (ten units per tracked furniture variant); never use it to invent real seller stock. Existing products are not a target for destructive re-seeding.

```sh
pnpm install --frozen-lockfile
pnpm env:init
pnpm seed                       # read-only source/asset validation
pnpm db:migrate                 # Payload database
pnpm --filter medusa db:migrate # separate Medusa database
pnpm --filter medusa seed       # store, region, channels, fulfillment
pnpm --filter medusa seed:catalog # furniture variants and sample product
```

Start the two services, configure the existing Payload service account (`PAYLOAD_SERVER_URL` and `PAYLOAD_API_KEY` on Medusa), and allow the Medusa → Payload sync to create/adopt product documents. Use the Medusa admin's existing sync workflow as needed; `pnpm --filter medusa reconcile` is a reconciliation report, not a substitute for sync. Then:

```sh
pnpm seed --target payload # fill synced documents, not replace authored content
```

For a local content-only preview without commerce, use `pnpm seed --target payload --standalone`; this does not create Medusa prices, carts, stock or Square products. `APP_ENV=staging pnpm seed --target payload` selects the staging env files. Confirm the target before running any write. See [Commands](COMMANDS.md).

Optional fixtures: `pnpm --filter medusa seed:ticketing` creates the separate showroom ticketing demo after the store seed; consult [Ticketing](TICKETING.md) and set `TICKETING_SEED_BUSINESS_ID` appropriately. `pnpm --filter @acme/payload seed:showroom-demo` is a local-only, idempotent room fixture requiring published catalog content and the showroom module. Neither is counted among the 129 catalog SKUs.

## 6. Existing merchant import and adaptation

Do not run demo seeds against an established Square or Medusa catalog. Choose an approved per-domain authority (Medusa-first, Square-first, hybrid), confirm the merchant and location, fetch existing product and variation IDs, and compare by stable SKU, title, price, currency and material. Report conflicts before any changes. Reuse the same auth, sync and commerce workflows across industries. Review proposals and provision isolated databases; do not create a second account or checkout system.

For a new business, replace the sample products, categories, material options, assets, brand and lead product selection. The furniture-specific validator, sample material set, image builder and publication scripts need review when adapting beyond furniture; do not use the ATELIER-only import commands on arbitrary merchant catalogs. Retain the shared contracts and provider adapters, not the furniture assumptions. See [Customizing](CUSTOMIZING.md) and [Square Business Connector](integrations/SQUARE-BUSINESS-CONNECTOR.md).

## 7. Reconcile the existing lighting variants

Square's three variation display-name updates were owner-approved and independently verified: Orb and Trio → Opal glass; Kiln → Unglazed ceramic. The prices and legacy SKUs remain unchanged. In Medusa, the new operator command first locates the three existing SKU/option identities, refuses missing/duplicate/shared option values, and previews the proposed in-place changes. Apply only in the correctly configured ATELIER runtime with catalog edits paused.

```sh
BUSINESS_SLUG=atelier pnpm --filter medusa reconcile:lighting-materials
# Explicitly apply the reviewed plan:
BUSINESS_SLUG=atelier ATELIER_LIGHTING_RECONCILE=apply pnpm --filter medusa reconcile:lighting-materials
```

The command uses the [Medusa option-value workflow](https://docs.medusajs.com/resources/references/medusa-workflows/updateProductOptionValuesWorkflow), variant update workflow and existing Payload sync. Verify actual Medusa price/stock and IDs before and after; the current command checks option/variant IDs and inventory flags, not all live price/quantity records. Review existing Payload authored material relationships, material-key gallery tags and 3D mappings in place. The three lighting photos stay held until these checks succeed and the manifest/publication mappings are updated. No live Medusa/Payload reconciliation is claimed here.

## 8. Media and publication requirements

At the documented checkpoint: all 129 records staged, 126 normal review-gated previews (70 generated furniture, 46 original product photographs, 10 sample photographs) and three original lighting photographs on hold. Zero unpictured SKUs. The last verified live Square readback had 0/129 variant image attachments. Staged does not mean published.

Configure server/operator secrets in the appropriate protected environment. Never commit credentials or put admin tokens in public/native variables.

| Configuration | Purpose |
| --- | --- |
| `BUSINESS_SLUG=atelier` | Explicit ATELIER importer guard |
| `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL` | Payload storage upload and HTTPS CDN delivery |
| `MEDUSA_MEDIA_BASE_URL`, `MEDUSA_MEDIA_ADMIN_TOKEN`, `MEDUSA_MEDIA_CDN_ORIGIN` | Scoped Medusa admin variant-link importer; CDN origin must match |
| `SQUARE_MEDIA_ENVIRONMENT`, `SQUARE_MEDIA_MERCHANT_ID`, `SQUARE_MEDIA_LOCATION_ID`, `SQUARE_MEDIA_ACCESS_TOKEN` | Explicit Square target and scoped multipart media credentials (ITEMS_READ, ITEMS_WRITE, MERCHANT_PROFILE_READ) |
| `PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY` | Existing Medusa service-account synchronization |

Source media review is mandatory: geometry, proportions, cushion count, hardware, color and material; verify generated versus original provenance; confirm the proposed Keel removable pad, outdoor fabric suitability and shared-assembly finishes. Never present a photographed material swatch as a seamless 3D texture tile. Do not release the three held original fixture images with misleading labels.

## 9. Deterministic 13-batch publication runbook

Use one reviewed commit/manifest and run sequentially. The current normal manifest contains 126 eligible records, with a maximum of ten per batch. The authoritative selection is the runtime dry-run plan (the following ranges are the snapshot at this commit). Batch receipts are local operational artifacts, not committed secrets or fabricated URLs.

| Batch | Count | First SKU | Last SKU |
| --- | ---: | --- | --- |
| 1 | 10 | `arbor-extending-table-natural-oak` | `atlas-task-chair-espresso-leather` |
| 2 | 10 | `atoll-outdoor-sofa-charcoal-felt` | `brim-bar-stool-espresso-leather` |
| 3 | 10 | `brim-bar-stool-ivory-boucle` | `cove-loveseat-terracotta-velvet` |
| 4 | 10 | `drift-daybed-cognac-leather` | `fathom-tallboy-natural-oak` |
| 5 | 10 | `fathom-tallboy-walnut` | `harbor-sectional-charcoal-felt` |
| 6 | 10 | `harbor-sectional-ivory-boucle` | `ledger-shelving-natural-oak` |
| 7 | 10 | `ledger-shelving-walnut` | `lune-upholstered-bed-sage-wool` |
| 8 | 10 | `mesa-coffee-table-natural-oak` | `pillar-console-travertine` |
| 9 | 10 | `pillar-console-walnut` | `sable-wardrobe-walnut` |
| 10 | 10 | `sample-charcoal-felt` | `sample-walnut` |
| 11 | 10 | `shore-lounge-chair-charcoal-felt` | `solace-swivel-chair-oatmeal-linen` |
| 12 | 10 | `solace-swivel-chair-sage-wool` | `tide-bench-natural-oak` |
| 13 | 6 | `tide-bench-walnut` | `weft-dresser-walnut` |

Validate at repository root:

```sh
pnpm seed
node tooling/variant-media/check.mjs packages/assets/seed/variant-media/manifest.json
node --test tooling/variant-media/manifest.test.mjs
```

For each reviewed batch, set `N` to its batch number. First run dry-runs; only execute the apply commands after reviewing that batch and verifying the environment. Payload dry-run is local validation; database preflight takes place before writes. Use the existing deployment's environment directly, not development dotenv files against production.

```sh
# Run from packages/payload with the target environment already set:
node src/seed/variant-media-cli.mjs ../assets/seed/variant-media/manifest.json --batch=$N
node src/seed/variant-media-cli.mjs ../assets/seed/variant-media/manifest.json --batch=$N --apply --reviewed
# Run from repository root with the target Medusa/Square settings:
node tooling/variant-media/link-medusa.mjs packages/assets/seed/variant-media/cdn-manifest-batch-$N.json
node tooling/variant-media/link-medusa.mjs packages/assets/seed/variant-media/cdn-manifest-batch-$N.json --apply --reviewed
node tooling/variant-media/publish-square.mjs packages/assets/seed/variant-media/manifest.json --batch=$N
node tooling/variant-media/publish-square.mjs packages/assets/seed/variant-media/manifest.json --batch=$N --apply --reviewed
```

Do not proceed past a failed batch. Read back exact delivered Bunny JPEG hashes, Payload gallery tags, Medusa variant links and Square attachments. Parent Square covers use documented default variants only; existing images stay. Preserve provider IDs, prices, stock and unrelated gallery rows. Retry using the same reviewed commit, batch number and receipt; do not recreate catalog records. Store verified provider results per SKU in an operational ledger. Review draft/published behavior and pause concurrent catalog editing. After label reconciliation the three held images need a separately verified publication plan; do not bypass the hold by moving files into the normal manifest.

## 10. Acceptance and troubleshooting

| Symptom | Check |
| --- | --- |
| `pnpm seed` reports stale catalog | Regenerate typed `catalog.ts` from `products.json` via the asset builder; do not hand-edit one projection |
| Missing product after Medusa seed | Check the target database, existing handle, sync/service-account setup, then fill Payload content |
| Wrong material chip or photo | Compare exact variant option value, Payload material/gallery tag and SKU; do not use a different variant's photo |
| Duplicate or shared SKU/option | Stop reconciliation, resolve provider identity and shared relationships explicitly |
| CDN hash mismatch | Inspect original bytes, storage path and CDN optimization; use the untransformed original |
| Square binary upload unavailable | Use the documented scoped multipart API importer, not JSON catalog upsert as a replacement |
| Missing Medusa or Bunny credentials | Configure the actual service runtime and storage zone; do not invent a deployment or URL |
| GitHub assets complete but store images absent | Check actual provider receipts and associations, not repository coverage |

Release acceptance requires full repository CI, Medusa/Payload database integration, all applicable provider readbacks, web/native product galleries, accessibility and device evidence, and owner review. These tests and actual deployment checks must be reported independently; a green preview deployment alone is not full acceptance.

## Related references

- [Variant-media implementation and provider runbook](integrations/ATELIER-VARIANT-MEDIA.md)
- [Square seed import preview](integrations/ATELIER-SQUARE-IMPORT-PREVIEW.md)
- [Square API image upload](https://developer.squareup.com/docs/catalog-api/upload-and-attach-images)
- [Medusa image associations](https://docs.medusajs.com/resources/references/medusa-workflows/batchVariantImagesWorkflow)
- [Bunny storage API](https://docs.bunny.net/reference/storage-api)
- [Backend, commands, environments, customization and merchant guide](README.md)


### Upholstered and mixed-material variants

The storefront uses one Bunny GLB per product. Tide’s cognac finish applies to the seat pad, Cairn’s wood finishes apply to the drawer between the stone slabs, and Linea’s cognac finish applies to the writing inset. The SKU photographs in `packages/assets/seed/variant-media/products/` show these constructions.

Keel’s natural-oak and walnut finishes use the bare timber seat. Selecting oatmeal linen reveals the removable cushion over the oak seat. To author a similar accessory, give its GLB morph target and material slot the same name, such as `finish_oatmeal_linen` for option value `oatmeal-linen`. Weight zero conceals the accessory and weight one shows it. Map the corresponding Payload option value to that slot. Keep the base product at its catalog dimensions and verify both selections in Viro.

When a storefront has no Medusa publishable key, product pages use the published Payload catalog for photographs, finish selection and approved models. Online purchasing requires a configured Medusa sales channel.
