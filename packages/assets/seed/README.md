# ATELIER seed assets

Read the [complete seed/catalog guide](../../../docs/SEED-CATALOG.md) before editing or importing any product or asset. The guide includes the complete product and SKU inventory, schema, setup order, ownership, environment configuration, reconciliation and publication batches.

`products.json` is the source and `catalog.ts` is generated. Keep stable SKU suffixes distinct from physical material overrides. Original photographs live in `media/`; exact SKU previews and review holds live in `variant-media/manifest.json`. Do not commit runtime CDN receipts or credentials. Run `pnpm seed` from the root before loading a database. See [source provenance](../../../docs/SOURCE_PROVENANCE.md) and the [publication runbook](../../../docs/integrations/ATELIER-VARIANT-MEDIA.md).
