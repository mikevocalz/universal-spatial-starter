# Catalog search

The dedicated storefront Search screen uses Medusa's v2.23.1 Search Module
for discoverability. This does not change Shop, cart, checkout, stock or prices.
Medusa still owns availability and regional pricing; the index ranks candidate
IDs. The server checks current publication, category visibility and
publishable-key channel scope against Medusa before returning any ID. The
app then loads regional cards through the existing Store Product API and
restores the ranking. Newly unpublished or reassigned items are withheld
even if the index misses an event. There are no raw filter expressions,
provider credentials, draft CMS documents, customer data or prices in the
search response.

## Configure

1. Make a separate Meilisearch deployment per environment or assign an isolated
   namespace. Use Meilisearch 1.18.0 or verify a newer version with the smoke
   command below. Use HTTPS on deployed environments; HTTP is accepted only
   for a local loopback test/development server. Keep the master key outside
   this app.
2. Configure the Medusa API and worker with `CATALOG_SEARCH_MODE=meilisearch`,
   a stable nonshared `CATALOG_SEARCH_PREFIX` such as `atelier-staging`, and
   `MEILISEARCH_ORIGIN`. Create two keys restricted to
   `${CATALOG_SEARCH_PREFIX}_*`: a search-only key (`search`) and a separate
   writer (`indexes.*`, `settings.*`, `documents.*`, `tasks.*`, `stats.get`).
   Put them only in the Medusa server environments as
   `MEILISEARCH_QUERY_KEY` and `MEILISEARCH_WRITE_KEY`. Do not put either in
   browser, Expo, CMS, or analytics variables. Keep production keys separate
   from staging. Keep the writer available to the worker where seeding runs.
3. On a **disposable local** Medusa database run its normal migration and
   seeded development initialization, then start the worker. The Search Module
   owns versioned physical indexes, seed batches, change-event dispatch and
   active-version swaps. Verify its per-index log and provider task status
   before directing storefront traffic to it. A configured provider failing
   a query returns a retryable error; it never silently switches technology.
4. `CATALOG_SEARCH_MODE=postgres` explicitly opts into the standard Medusa
   PostgreSQL search provider and the Search screen labels it Basic. Off is
   the default and preserves the previous Store Products filter, not the Search
   Module. Older servers without the capability endpoint also keep that filter.
   A configured provider search failure still does not fall back. None of these
   modes adds Redis. Use an edge limiter before
   horizontal scale; the endpoint's bounded per-process burst limit does not
   coordinate across replicas. Keep edge/proxy logs free of search bodies.

Measure provider availability before activation. Existing deployments are
not changed by a branch push. Consult the [Medusa Search Module guide](
https://docs.medusajs.com/resources/infrastructure-modules/search) and
[Meilisearch access policy guide](https://www.meilisearch.com/docs/learn/security/master_api_keys).

## Verification

```sh
# Run at the repo root; executable must be local. This test spins up its own
# loopback Meilisearch process and data directory with disposable access keys.
MEILISEARCH_TEST_BIN=/path/to/local/meilisearch \
CATALOG_SEARCH_TEST_POSTGRES_URL=postgresql://local@127.0.0.1:5432/disposable \
node --experimental-transform-types apps/medusa/scripts/catalog-search-provider-smoke.mts
```

PostgreSQL is optional for the provider smoke; give it a disposable local
server to exercise serving against newer DB visibility than the index. The
fixture uses a temporary table, not the real commerce tables. This is not
a full boot of Medusa over HTTP. Verify that boot, browser/native Search
view, index upgrade, and provider downtime against your configuration before
activation. Storefront analytics uses the consent-aware event registry and
counts visible first-page matches without sending typed text.

Current scope: Product results, live scoped category filtering, category and
collection index lifecycle, typeahead updates, sorting/paging/error states.
The category and collection indexes are not yet public result types; there is
no public brand/CMS index or region-aware price index. Scope for ongoing work:
cross-entity update fan-out (category and channel association changes),
distributed limits, fresh full checkout and actual native/XR runtime evidence.
