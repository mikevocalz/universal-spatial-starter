# ATELIER variant media

For the complete product inventory, schema, seed setup and deterministic publication batch ranges, start at [Seed catalog and products](../SEED-CATALOG.md). This page retains implementation history; the current coverage and release state are reported separately in the canonical guide and live provider readbacks.


The approved Square demo catalog contains 51 items and 129 variants (50 furniture products / 119 variants plus 10 material sample variations). A seller-side readback on 2026-12-04 matched all SKUs/prices/categories, with no inventory quantity changes. No image upload was performed by that catalog import.

## Generated image pack

The first image batch consists of 10 material-sample photographs and 10 furniture variant previews (Arc: five; Ridge: two; Mesa: one; Slate: two). See `atelier-generated-media-manifest.json` for SHA-256 hashes, file paths and SKUs. All 20 JPEG previews and their manifest are checked into `packages/assets/seed/variant-media/`. The images were restored from the generated binary patch and each Git blob SHA matched the original. No separate archive or manual file transfer is necessary. Subsequent batches add two Form Lounge Chair upholstery previews (espresso leather and ivory bouclé, 876 × 876) and three Solace Swivel Chair upholstery previews (oatmeal linen, sage wool and terracotta velvet, 621 × 621 native crops). All 129 SKU image records are staged: 126 review-gated preview assets (70 generated furniture variants, 46 original catalog photographs, and 10 swatches) plus three original lighting photographs held for material-taxonomy reconciliation. No SKU is unpictured. The three held photographs are deliberately excluded from all provider publication plans. Three existing mixed-material assemblies have original lifestyle previews for the exact component named by their SKU: Tide cognac leather pad on walnut, Cairn walnut drawer between stone slabs, and Linea cognac inset on natural oak. These are not evidence of distinct construction. Confirm the actual variant definition and customer-facing material description before publication. No SKU identifiers, seller records or material taxonomy were changed. Four Canto, Keel and Nave generated finish previews have native 627 × 627 JPEG crops with verified Git blob identities and SHA-256 manifest entries. Five new 512 × 512 review-gated previews cover Pillar walnut, Strata natural oak, Reed walnut, and Vale sage wool and terracotta velvet; their JPEG bytes match the manifest hashes and Git blob identities. The Terra, Drift and Mesa alternate-finish previews are in the generated manifest. The preceding batch adds Ridge oatmeal linen and Loom ivory bouclé/sage wool as native 512 × 512 review-gated JPEGs with verified SHA-256 and Git blob identities. Arbor walnut and Atlas cognac leather use their own visually inspected original lifestyle photos because their declared packshots are unavailable. The validator permits those two exact default-finish lifestyle sources only. All generated previews remain review-gated; no provider upload has been performed. No placeholder files or invented CDN URLs are used. Additional batches reuse visually inspected original full-resolution catalog packshots for their documented default material SKUs. These are source previews, not new AI generations; their bytes are checked against the existing catalog image and the manifest records provenance. All remaining furniture photos are explicitly listed in `atelier-variant-media-coverage.json`; each row points to the original starter packshot or lifestyle photo, when available. All generated previews need visual review against those originals (including matching shape, cushion count, hardware and dimensions) before going live. Do not treat generated swatches with a background/edge as seamless 3D texture tiles.

### Outstanding visual and catalog review

The Quarry, Dune and Cove alternate-finish render attempts were not added: the images changed the table taper, sofa construction or loveseat feet. Subsequent corrected previews for those six SKUs are now committed and remain review-gated. Earlier Harbor oatmeal linen and ivory bouclé renders merged separate seat modules; corrected previews are now committed. The Quarry walnut retry also reversed the taper and was excluded. An earlier Tide natural oak render was excluded because the generated seat pad was thicker than the original; the corrected thin-pad preview is now committed. Tide cognac leather has a shared-assembly lifestyle preview showing the existing leather pad; confirm whether the SKU is intended to be a distinct construction before publication. Keel oatmeal linen requires confirmation of its upholstery construction; Grove walnut and both Brim alternate finishes are now committed. A labeled composite was discarded rather than treated as individual SKU photography. Three lighting SKUs also require explicit material taxonomy review: Orb Pendant and Trio Chandelier are tagged `ivory-boucle` despite their opal-glass design notes, and Kiln Wall Sconce is tagged `travertine` despite its ceramic design note. Do not silently substitute photos, change existing seller SKU identifiers or create variants to resolve these discrepancies.


### Office variant batch

Seven generated-preview JPEGs were added for Linea walnut, Ledger walnut, Atlas espresso leather and charcoal felt, Folio natural oak, and Perch terracotta velvet and ivory bouclé. Each 512 × 384 contact-sheet cell was proportionally resampled to 683 × 512; these are preview assets, not native-resolution or production-approved photos. Linea cognac leather has a shared-assembly lifestyle preview showing the existing leather writing surface; distinct construction remains unconfirmed. The manifest now covers 103/129 SKUs (50 generated product previews, 43 original photos and 10 swatches), with 26 outstanding. No live provider uploads were performed.

### Lighting and outdoor batch

Ember walnut, Beacon natural oak, Shore charcoal felt and Sol charcoal felt were added as generated previews with verified original transfer blob identities and SHA-256 descriptors. The 627 × 418 source panels were proportionally resampled to 768 × 512. Lantern natural oak was excluded because the carrying-loop attachment changed; Atoll charcoal felt was excluded because the teak frame and slat layout changed. Outdoor charcoal felt is a seed material label, not proof of weather resistance; confirm performance and exact finish before publication.

### Final coverage blockers

The corrected Atoll charcoal felt and Keel oatmeal linen previews are staged as 883 × 883 JPEGs. Keel proposes a thin removable linen pad on the original oak frame; confirm construction and dimensions before publication. Atoll retains the four side boards and two front rails; confirm outdoor fabric performance. Orb and Trio are opal glass and Kiln is unglazed ceramic per the original design notes, despite the legacy variant material keys. Their exact original JPEGs are staged under `blocked/products/`, in `manifest.blockedAssets`, with `review: material-conflict`, depicted material, source path and SHA-256. They are byte-verified separately and excluded from `readPack().assets`, Payload/Bunny and Square plans. Medusa rejects the same conflicting SKU keys even if manually supplied in a CDN manifest. `missing` denotes SKUs excluded from the normal publication plan; `unpictured` denotes SKUs without any staged image. No source SKU, product, price, or provider identifier is changed. Resolve customer-facing material taxonomy across commerce, CMS and provider mappings before removing the hard hold. Reject misleading generated status collages. The three same-assembly sources are explicitly allowlisted by exact SKU and original lifestyle path, and remain review-gated. All other non-default source substitutions remain prohibited.

## Storefront behavior

Payload already has `products.gallery[].materialKey`. Product detail now retains the tag. Both web and native display the selected material's photos first and then shared editorial imagery. Another variant's tagged photos are never used as a fallback. The UI resets gallery/lightbox selection when the SKU changes and distinguishes a matching photo from shared photography. Medusa's scoped variant images are used where appropriate. No raw HTML, new state library, changes to checkout or hardcoded furniture palette in the component.

## Verify and import

All commands are operator-run. Default is dry-run; use `--batch=N --apply --reviewed` only after reviewing the generated previews and selecting the correct merchant/deployment. Pause catalog editing during the apply because gallery/product image arrays are read-modify-write. Do not run against another business's catalog.

```sh
node tooling/variant-media/check.mjs packages/assets/seed/variant-media/manifest.json
node --test tooling/variant-media/manifest.test.mjs
pnpm --filter @acme/app test
```

For Payload/Bunny, use the existing deployment credentials (do not paste them into chat or commit them), set BUSINESS_SLUG=atelier explicitly, and run from `packages/payload`:

```sh
node --env-file-if-exists=../../.env --env-file-if-exists=../../.env.local src/seed/variant-media-cli.mjs ../assets/seed/variant-media/manifest.json
# Only after reviewing the images and checking the target:
node --env-file-if-exists=../../.env --env-file-if-exists=../../.env.local src/seed/variant-media-cli.mjs ../assets/seed/variant-media/manifest.json --batch=N --apply --reviewed
```

It uses the existing Payload media collection and Bunny hooks; uploads content-addressed JPEGs, verifies Bunny delivery, adds gallery rows without replacing other photography, and writes a local CDN manifest alongside the input (do not commit the generated CDN manifest). Drafts remain drafts; a Medusa-only sample product can receive its photo via the Medusa linker instead. It does not change Materials.swatch, which is also used for spatial material retexturing.

For Medusa, use the native admin token in MEDUSA_MEDIA_ADMIN_TOKEN, MEDUSA_MEDIA_BASE_URL and MEDUSA_MEDIA_CDN_ORIGIN, from the correct ATELIER deployment. Run:

```sh
node tooling/variant-media/link-medusa.mjs packages/assets/seed/variant-media/cdn-manifest-batch-N.json
node tooling/variant-media/link-medusa.mjs packages/assets/seed/variant-media/cdn-manifest-batch-N.json --apply --reviewed
```

The linker validates SKUs and CDN origin, preserves existing images/IDs, adds new images to the parent product, then links each image to the Medusa variant through its native image association endpoint. It reads back the association. No price, stock or variant-list mutations.

For Square use the connected merchant's scoped token (ITEMS_READ, ITEMS_WRITE, MERCHANT_PROFILE_READ), SQUARE_MEDIA_ENVIRONMENT (sandbox or production), SQUARE_MEDIA_MERCHANT_ID, SQUARE_MEDIA_LOCATION_ID and SQUARE_MEDIA_ACCESS_TOKEN. This is a standalone operator-only utility, not a bypass of the app's Sandbox-only token broker; production usage needs explicit merchant review. Run:

```sh
node tooling/variant-media/publish-square.mjs packages/assets/seed/variant-media/manifest.json
node tooling/variant-media/publish-square.mjs packages/assets/seed/variant-media/manifest.json --batch=N --apply --reviewed
```

It checks the connected merchant/location and exact seed product/variant/SKU/price, sends multipart CreateCatalogImage to Square, attaches it to the matching existing variant, supplies an item cover only when the parent lacks one, and verifies the image association. Existing photos stay; no price or stock is changed. Uses stable request keys. Do not invoke the JSON catalog upsert as a substitute for binary upload. Provider acceptance and full repo CI still need execution; these scripts are not evidence that uploads occurred.

## References and skills

- Square upload: https://developer.squareup.com/docs/catalog-api/upload-and-attach-images
- Square multipart endpoint: https://developer.squareup.com/reference/square/catalog-api/create-catalog-image
- Medusa product media: https://docs.medusajs.com/resources/commerce-modules/product/guides/manage-with-admin-api
- Medusa variant associations: https://docs.medusajs.com/resources/references/medusa-workflows/batchVariantImagesWorkflow
- Bunny Storage: https://docs.bunny.net/reference/storage-api
- Existing Payload skill (version matched, see AGENTS.md), domain modeling, shared native/web patterns, Callstack React Native testing/best practices, no-AI-slop copy and the project-specific universal-business-adaptation skill. Full native/device testing must be reported separately. No new third-party assets or credentials are in this change.

### Grove, Sill and Brim finish batch

Four distinct 627 × 627 generated JPEG previews cover Grove walnut, Sill walnut, and Brim espresso leather and ivory bouclé. Each uses its exact catalog SKU and verified content hash. They remain publication-review gated. Hearth and Lune alternate-finish attempts were excluded because the headboard construction changed; keep those three SKUs missing pending accurate renders.

### Bedroom variant batch

Six review-gated previews cover Weft walnut, Sable natural oak, Bower ivory bouclé and sage wool, Fathom natural oak, and Cairn natural oak. Native 627 × 418 panels were proportionally resampled to 768 × 512 to meet the validator minimum. Cairn natural oak proposes an oak drawer with retained travertine slabs; the walnut finish remains missing pending clarification. No provider upload is claimed.

### Corrected Quarry and Dune previews

Four additional native-resolution 627 × 627 JPEG previews are committed: Quarry walnut, and Dune ivory bouclé, sage wool, and charcoal felt. The corrected renders preserve the recessed and downward-tapered drum form and the Dune two-back-cushion, single bench cushion, separate upholstered front rail and oak plinth design. Cove and Harbor attempts remain excluded for construction mismatches. Coverage at this commit: 111/129; 18 remaining. These remain generated previews, not publication-approved images.

### Corrected seating and bedroom previews

The corrected Cove ivory bouclé/terracotta velvet, Harbor oatmeal linen/ivory bouclé, Hearth natural oak and Lune oatmeal linen/sage wool preview batch preserves the principal turned-foot, modular-seat, vertical-headboard and wraparound-headboard designs. Seven individual 683 × 512 JPEG previews were proportionally resampled from native contact-sheet crops and remain review-gated for final material/geometry checks. No live provider uploads were performed.

### Final alternate-finish correction batch

Tide natural oak, Arbor natural oak and Lantern natural oak were added as three native 623 × 623 JPEG previews. All three preserve the main construction and selected finish and have matching Git blob identities and SHA-256 manifest entries. They remain review-gated. Atoll charcoal felt was excluded again because of extra teak side slats. The eight missing SKUs are listed in the coverage ledger: Atoll charcoal felt, Tide cognac leather, Keel oatmeal linen, Cairn walnut, Linea cognac leather, Orb and Trio ivory bouclé, and Kiln travertine. No production catalog or provider image upload was performed.

### Final coverage readback

129/129 image records staged; 126 normal previews awaiting publication review and 3 material-conflict originals on enforced hold. Zero absent images. No production publication or full CI success is claimed. Review the exact SKU/material mapping and reconcile the lighting material labels without recreating or deleting seller variants.


### Batched publication protocol

The 126 non-held previews are partitioned in stable ascending SKU order, ten at a time (13 batches; the final batch contains six). The three legacy lighting holds remain excluded. Dry-run without a batch enumerates the plan; dry-run with `--batch=N` selects exactly one batch. Every actual Square or Payload write requires both the explicit batch and `--reviewed`. Use the same manifest commit for all three systems. Do not run concurrent catalog writers. Review each batch's full product geometry, physical material definition and identity before applying it, especially Keel's proposed seat pad, outdoor fabric weather resistance and shared-assembly previews.

1. Run the asset checker and manifest tests, then dry-run Square and Payload for batch N. The Payload dry-run reports local validation only; its deployment/database preflight runs before writes.
2. Upload the reviewed batch through the existing Payload/Bunny importer. It reads back the exact delivered JPEG hash and Payload material gallery tag; CDN transformations must not change the original bytes used for the import.
3. Dry-run then apply Medusa using the matching `cdn-manifest-batch-N.json` receipt, which contains the batch index, total, count and digest. Never regenerate the manifest from guessed URLs. Read back variant links.
4. Dry-run then apply Square for the same batch. Attach images to exact existing variants; a missing parent cover is added only from the documented default variant, never whichever alternate happened to be in a batch first.
5. Record the provider IDs, hash, and verified readback before proceeding. A failed batch can be retried using the same manifest and batch number; do not advance past a failure or create duplicate products. No inventory, price, or SKU changes are part of this operation.

The material reconciliation preview is separate: rename the three existing Square variation display names in place (Orb Pendant and Trio Chandelier: Ivory boucle → Opal glass; Kiln Wall Sconce: Travertine → Unglazed ceramic). Preserve the legacy SKU and variation/product identities, existing prices, and location/stock settings. Only release the lighting holds after corresponding Medusa option labels, Payload customer-facing material descriptions and provider readbacks agree. Do not treat a legacy SKU suffix as the physical material. The owner approved the exact seller-side changes; all three Square display names were corrected and verified on 2026-12-04 at 23:14 ET (2026-12-05 04:14 UTC). Medusa/Payload reconciliation and image publication are still pending.

### Square lighting material reconciliation — verified readback

The approved three-object sparse update changed only the existing variation display names. A separate full catalog readback returned 51 items, 129 unique SKUs, and zero variant image attachments. Existing SKU keys remain stable for provider reconciliation; they are not customer-facing material names.

| Product | Stable SKU | Verified Square variation name | Unchanged USD price |
| --- | --- | --- | ---: |
| Orb Pendant | orb-pendant-ivory-boucle | Opal glass | $595.00 |
| Kiln Wall Sconce | kiln-wall-sconce-travertine | Unglazed ceramic | $295.00 |
| Trio Chandelier | trio-chandelier-ivory-boucle | Opal glass | $1,895.00 |

All three retained their original variation IDs, tracked-inventory and sold-out location settings, sellable/stockable flags and fixed USD prices. No inventory quantity write, variant creation, SKU change, or image upload was requested or performed in this batch. The legacy material holds remain enforced in the repository until the Medusa/Payload option labels and material descriptions are reconciled and verified in the target deployment. Do not re-seed or recreate these existing variations to change their display labels. Do not infer physical material from the legacy SKU suffix. The next deployment work must preserve the existing ten material-sample SKUs and avoid adding lighting material samples automatically.

### Lighting material reconciliation — repository implementation

The approved lighting overrides are now explicit in the seed catalog. Legacy material keys remain stable SKU suffixes; Medusa fresh seeds use the actual physical option values (opal-glass and unglazed-ceramic), while the ten material-sample variants still derive from the unchanged legacy material list. Fresh Payload content no longer assigns the incorrect global fabric/stone relationships. The storefront labels the actual option values without inventing sample images. The image publication holds intentionally remain until live reconciliation is verified.

In the configured ATELIER Medusa runtime, run a dry-run first:

```sh
BUSINESS_SLUG=atelier pnpm --filter medusa reconcile:lighting-materials
# Only after verifying the dry-run against the intended merchant and database:
BUSINESS_SLUG=atelier ATELIER_LIGHTING_RECONCILE=apply pnpm --filter medusa reconcile:lighting-materials
````

This uses the native updateProductOptionValuesWorkflow and updateProductVariantsWorkflow for three existing product-exclusive option values, then the existing Payload sync. It refuses missing/duplicate SKUs and shared option/value IDs, verifies stable variant/option IDs and inventory flags, and checks the synced option and variant labels. Catalog editing must be paused during the run. Existing authored Payload material relationships, spatial mappings, and any legacy gallery tags require scoped review; do not rename shared materials or relabel existing photographs automatically. No runtime execution, provider image upload or release of the three holds has been performed in this commit.
