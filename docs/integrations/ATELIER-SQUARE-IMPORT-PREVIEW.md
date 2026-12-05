# ATELIER → Square import preview (review only)

Source: `packages/assets/seed/products.json`, `apps/medusa/src/scripts/seed-catalog.ts`, `apps/medusa/src/scripts/seed-samples.ts` at the branch base. **No Square write was performed.** The target must be an owner-confirmed merchant/location; demo data must not leak to another merchant. Use Square Sandbox for testing. The reviewed prices are USD; all variants of a furniture product share its seeded price. Preserve the listed SKUs; no guessed real stock, taxes, images, live payment, order or customer changes. Import categories before products; match existing variants by SKU and provider ID; skip exact matches; report conflicts, never overwrite without confirmation. Small batches of at most ten objects; use stable idempotency keys and read back mappings. This preview excludes event ticketing seeds and non-catalog fixtures.

**51 products, 129 variants (10 material sample variants).**

| Product | Category | Price per variant (USD) | Variants (SKU suffix; sample SKUs start with sample-) | SKU prefix |
| --- | --- | ---: | --- | --- |
| Arc Modular Sofa | living | $3495.00 | ivory-boucle, oatmeal-linen, sage-wool, charcoal-felt, terracotta-velvet | arc-sofa- |
| Form Lounge Chair | living | $1895.00 | cognac-leather, espresso-leather, ivory-boucle | form-lounge-chair- |
| Solace Swivel Chair | living | $1295.00 | ivory-boucle, oatmeal-linen, sage-wool, terracotta-velvet | solace-swivel-chair- |
| Terra Dining Table | dining | $2695.00 | travertine, walnut, natural-oak | terra-dining-table- |
| Drift Daybed | living | $2195.00 | cognac-leather, espresso-leather, oatmeal-linen | drift-daybed- |
| Halo Floor Lamp | lighting | $695.00 | travertine | halo-floor-lamp- |
| Mesa Coffee Table | living | $1895.00 | travertine, walnut, natural-oak | mesa-coffee-table- |
| Quarry Side Table | living | $695.00 | travertine, walnut | quarry-side-table- |
| Dune Three-Seat Sofa | living | $4295.00 | oatmeal-linen, ivory-boucle, sage-wool, charcoal-felt | dune-sofa- |
| Cove Loveseat | living | $2895.00 | sage-wool, ivory-boucle, terracotta-velvet | cove-loveseat- |
| Harbor Sectional | living | $6895.00 | charcoal-felt, oatmeal-linen, ivory-boucle | harbor-sectional- |
| Ridge Armchair | living | $2195.00 | espresso-leather, cognac-leather, oatmeal-linen | ridge-armchair- |
| Loom Ottoman | living | $795.00 | terracotta-velvet, ivory-boucle, sage-wool | loom-ottoman- |
| Pillar Console | living | $2495.00 | travertine, walnut | pillar-console- |
| Strata Media Unit | living | $3295.00 | walnut, natural-oak | strata-media-unit- |
| Reed Bookcase | living | $2795.00 | natural-oak, walnut | reed-bookcase- |
| Tide Bench | living | $1295.00 | walnut, natural-oak, cognac-leather | tide-bench- |
| Vale Accent Chair | living | $1595.00 | ivory-boucle, sage-wool, terracotta-velvet | vale-accent-chair- |
| Canto Dining Chair | dining | $695.00 | ivory-boucle, oatmeal-linen, cognac-leather | canto-dining-chair- |
| Keel Dining Bench | dining | $1195.00 | natural-oak, walnut, oatmeal-linen | keel-dining-bench- |
| Nave Sideboard | dining | $3595.00 | natural-oak, walnut | nave-sideboard- |
| Grove Round Dining Table | dining | $2495.00 | natural-oak, walnut | grove-round-table- |
| Brim Bar Stool | dining | $595.00 | cognac-leather, espresso-leather, ivory-boucle | brim-bar-stool- |
| Sill Counter Stool | dining | $495.00 | natural-oak, walnut | sill-counter-stool- |
| Arbor Extending Table | dining | $3895.00 | walnut, natural-oak | arbor-extending-table- |
| Hearth Bed | bedroom | $3495.00 | walnut, natural-oak | hearth-bed- |
| Lune Upholstered Bed | bedroom | $3195.00 | ivory-boucle, oatmeal-linen, sage-wool | lune-upholstered-bed- |
| Cairn Nightstand | bedroom | $895.00 | travertine, walnut, natural-oak | cairn-nightstand- |
| Weft Dresser | bedroom | $2995.00 | natural-oak, walnut | weft-dresser- |
| Sable Wardrobe | bedroom | $4595.00 | walnut, natural-oak | sable-wardrobe- |
| Bower Bedroom Bench | bedroom | $995.00 | oatmeal-linen, ivory-boucle, sage-wool | bower-bedroom-bench- |
| Fathom Tallboy | bedroom | $2695.00 | walnut, natural-oak | fathom-tallboy- |
| Slate Desk | office | $2495.00 | walnut, natural-oak | slate-desk- |
| Linea Writing Desk | office | $1795.00 | natural-oak, walnut, cognac-leather | linea-writing-desk- |
| Atlas Task Chair | office | $1295.00 | cognac-leather, espresso-leather, charcoal-felt | atlas-task-chair- |
| Ledger Shelving | office | $2195.00 | natural-oak, walnut | ledger-shelving- |
| Folio Cabinet | office | $1895.00 | walnut, natural-oak | folio-cabinet- |
| Perch Stool | office | $395.00 | sage-wool, terracotta-velvet, ivory-boucle | perch-stool- |
| Ember Table Lamp | lighting | $395.00 | travertine, walnut | ember-table-lamp- |
| Orb Pendant | lighting | $595.00 | ivory-boucle | orb-pendant- |
| Kiln Wall Sconce | lighting | $295.00 | travertine | kiln-wall-sconce- |
| Beacon Reading Floor Lamp | lighting | $895.00 | walnut, natural-oak | beacon-floor-lamp- |
| Lantern Portable Lamp | lighting | $195.00 | walnut, natural-oak | lantern-portable-lamp- |
| Trio Chandelier | lighting | $1895.00 | ivory-boucle | trio-chandelier- |
| Atoll Outdoor Sofa | outdoor | $3895.00 | oatmeal-linen, charcoal-felt | atoll-outdoor-sofa- |
| Shore Outdoor Lounge Chair | outdoor | $1695.00 | oatmeal-linen, charcoal-felt | shore-lounge-chair- |
| Terrace Outdoor Dining Table | outdoor | $3295.00 | travertine | terrace-dining-table- |
| Pier Outdoor Dining Chair | outdoor | $595.00 | oatmeal-linen | pier-outdoor-chair- |
| Sol Sun Lounger | outdoor | $1995.00 | oatmeal-linen, charcoal-felt | sol-sun-lounger- |
| Basalt Fire Table | outdoor | $2795.00 | travertine | basalt-fire-table- |
| Material samples | No category | $5.00 | charcoal-felt, cognac-leather, espresso-leather, ivory-boucle, natural-oak, oatmeal-linen, sage-wool, terracotta-velvet, travertine, walnut | sample- |

## Current reconciliation status

This table is the historical import preview. Subsequent owner-approved Square writes and catalog readback verified 51 items and 129 unique SKUs. The three lighting variation display names were corrected in place; existing SKU keys and prices remain stable. For current seed definitions, physical material overrides and live media blockers, use the [canonical seed catalog guide](../SEED-CATALOG.md). No image upload is implied by the import readback.
