# Catalog taxonomy projection

Medusa remains authoritative for category structure and ordering, collections,
tags and product media links. Payload's separate `catalog-taxonomy` collection
lets authorized staff inspect the latest successful projection without
rewriting any existing product copy, drafts, image assets or published pages.
It is not a storefront inventory or a second source of pricing.

The projection uses stable Medusa source IDs, namespaced by record kind, with
a unique external key. Product relationship references point to projected
Medusa records by stable key, not by an editable title or handle. Only
published Medusa products have product mapping rows. The collection is
restricted to staff and its existing service account; write access is reserved
for that account. No public API grants anonymous access to the projection.

## Setup and repair

1. Test on disposable databases first. Apply the Payload schema migration
   before enabling the Medusa worker. Do not reuse any production key or run
   a live migration from this guide.
2. Use the existing `PAYLOAD_SERVER_URL` and Medusa `PAYLOAD_API_KEY` service
   account configuration. Add `PAYLOAD_TAXONOMY_SYNC_ENABLED=true` to the
   Medusa server/worker environment only after validation. Off is the default.
3. Run `pnpm --filter medusa sync:catalog-taxonomy` on a dedicated dev instance.
   Verify a second run reports no creates, updates or deletes for unchanged
   data. Try rename, reorder, reparent, unpublish and deletion in Medusa.
4. The Medusa worker reconciles every 15 minutes. It pages source records,
   serializes reconcile runs via the existing PostgreSQL lock, validates
   hierarchy/references and writes only changed rows. A failed write prevents
   pruning. The next scheduled run or the manual command can repair it.
   If a missing relation is reported, verify the graph/catalog then rerun
   instead of manually pruning Payload.

The projection is eventually consistent across different services. A source
edit during pagination can require a retry; there is no cross-database
transaction. Brand taxonomy is not inferred from merchant metadata, and media
links are stable Medusa identifiers, not imported assets or credentials.

Run the local projection and access smoke with pnpm --filter medusa test:catalog-taxonomy. Add CATALOG_SEARCH_TEST_POSTGRES_URL pointing at a clean disposable local PostgreSQL database to exercise the exact DDL and persisted reconciliation. The fixture rolls back its test schema; it does not test the entire Payload server.
