# Catalog search

Shop, Search and the Inbox product pickers use Meilisearch for typed public
product queries. It returns ranked IDs through the Medusa store API. Medusa
checks current publication, category visibility and sales-channel scope and
supplies the live cards, regional prices and inventory. Inbox also checks the
published Payload relationship using the existing session. An unavailable
index produces a retry state. It never changes engines silently. Web uses
TanStack Query to join duplicate in-flight requests. Native uses a small
in-flight map to keep the same behavior without adding the full query runtime
to Hermes. Neither stores results or search terms after completion.

## Provision public search

1. Create a Meilisearch deployment or isolated namespace for each environment.
   Use 1.18.0 or verify the chosen version with the provider smoke below.
2. On the Medusa API and worker, set `CATALOG_SEARCH_MODE=meilisearch`,
   `CATALOG_SEARCH_PREFIX` (such as `atelier-staging`) and `MEILISEARCH_ORIGIN`.
   Use HTTPS outside local development. A localhost HTTP URL works for local
   development and disposable tests.
3. Set `MEILISEARCH_QUERY_KEY` to a server-only, search-only key and
   `MEILISEARCH_WRITE_KEY` to a separate server-only key with
   `indexes.*`, `settings.*`, `documents.*`, `tasks.*` and `stats.get`.
   Scope both keys to `${CATALOG_SEARCH_PREFIX}_*` on the public deployment.
   Do not put these keys in Next.js public variables, Expo, Payload, or analytics.
4. Run Medusa migrations, seed the development catalog and start the Medusa
   worker. Check the versioned index seed and the Meilisearch task status.
   Confirm `GET /store/catalog-search` reports `meilisearch`, then query
   `POST /store/catalog-search` with a storefront publishable key and verify
   a known published product and a misspelling. A second sales channel should
   not see products outside its key scope.
5. Use a shared edge rate limiter for multi-replica production. Keep query
   text out of analytics and proxy logs. Never reuse production keys in staging.

A fresh standalone install can still browse without running Meilisearch.
An empty query is browsing through Store Products, not alternate search.
`off` and `postgres` are backend boot modes for deployments and tests without
Meilisearch. Neither handles the storefront's typed catalog queries. Those
return 503 until Meilisearch is configured and serving.

## Provision staff POS search

Set `MEILISEARCH_STAFF_ORIGIN`, `MEILISEARCH_STAFF_QUERY_KEY` and
`MEILISEARCH_STAFF_WRITE_KEY` on the Medusa API and worker **in addition** to
the public configuration. Use a separate Meilisearch deployment and distinct
credentials. Scope the staff keys to
`${CATALOG_SEARCH_PREFIX}_starters_staff_variants_v*` on that deployment with
the same query/write permissions as above. Partial configuration, matching
origins or shared keys are refused at boot. Do not add this index to Medusa's
generic public search allowlist.

The POS free-text lookup checks the staff member's location grant before
querying. Medusa rechecks the live channel, publication and category before
returning price and inventory. Generic admin search gets no private index hits
without a location channel. Email addresses, customers, attendee records,
payment data, prices and inventory are not written to this index. Without the
staff instance, typed POS lookup gives a retryable unavailable state. Browsing
and exact barcode/SKU scans continue to use live Medusa data.

## Search surface audit

| Surface | Control | Data and scope |
| --- | --- | --- |
| Web header, phone navigation, tablet/foldable/XR shell | Existing Search affordance | Opens the same catalog search without changing navigation rules |
| Dedicated Search, Shop catalog, restaurant catalog fallback | Shared `SemanticSearchBar` | Meilisearch; ranked IDs rechecked and hydrated by Medusa |
| Inbox product share and quote picker | Shared `SemanticSearchBar` | Same public Meilisearch ranking, live variants, published Payload relationship |
| Native/web POS Sell | Shared `SemanticSearchBar` | Staff Meilisearch for typed lookup; exact live Medusa for scans |
| Medusa Admin POS register and Ticketing attendees | Shared DOM-host search treatment | Staff Meilisearch for POS; session-scoped transactional attendee lookup |
| CRM Customer directory | Shared `SemanticSearchBar` | Existing Payload staff/advisor-scoped lookup; names and email stay out of the index |
| Native lab and adaptive pane filters | Shared `SemanticSearchBar` | Local filtering of already-loaded content; no network request |
| Spaces, Showroom, product/configurator, account, checkout | No standalone typed search found | Use the existing global Search affordance |
| Framework-owned Medusa/Payload admin lists | Framework controls | Their original permissions apply; not wired to the public search index |

The public catalog exposes product results today. Category and collection
indexes support the catalog's taxonomy, not standalone result cards. Editorial
CMS pages and private business records are not indexed by this change.

## Verify before launch

```sh
MEILISEARCH_TEST_BIN=/path/to/meilisearch \
  node --experimental-transform-types apps/medusa/scripts/catalog-search-provider-smoke.mts
pnpm --filter @acme/commerce test
pnpm --filter @acme/app test:native
pnpm --filter storybook test SearchBar.stories
```

The provider smoke owns its server and keys. An optional disposable
`CATALOG_SEARCH_TEST_POSTGRES_URL` exercises the live-visibility rule against a
database fixture. It is not a deployed end-to-end test.

For the full Medusa HTTP test, point the documented public and staff variables
at two **disposable local** Meilisearch processes and set the test database
variables (`DB_HOST=localhost`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`).
Use a unique index prefix. The suite creates its own database and reindexes
the fixture before checking public results, location-scoped POS results, staff
denial, generic admin isolation and exact SKU lookup.

```sh
CATALOG_SEARCH_STACK_TEST=true TEST_TYPE=integration:http MEDUSA_DISABLE_TELEMETRY=true   pnpm --filter medusa exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js   --runInBand --forceExit --runTestsByPath integration-tests/http/square-pos.spec.ts   -t 'checks both real Meilisearch indexes'
```


At a minimum, check typing, debouncing, keyboard submit, clear/focus, loading,
empty, pagination and retry at narrow and wide web widths, on iOS and Android,
and on the supported tablet, folded/unfolded and spatial targets. In a seeded
staging stack, also verify wrong-channel products, staff denial before lookup,
an exact barcode scan while the index is down, and a product removed from the
channel while its index document is stale. Product changes that affect linked
variants or taxonomy can require a reindex until their event fan-out is verified.
