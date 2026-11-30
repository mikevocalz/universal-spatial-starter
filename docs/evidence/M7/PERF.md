# M7 performance

No storefront, app or bundle code changed, so the web and Expo bundle budgets are unaffected. Nothing was measured in this PR.

The reconcile's cost, from the code (NOT VERIFIED by measurement):

- Medusa: one Query call per 200 products (`id`, `handle`, `variants.id`, `variants.title`). 50 seed products is one call.
- Payload: one REST page per 200 product documents at `depth=0`, read as the sync's service account.
- Memory: both catalogs are held at once. At 10,000 products with 5 variants each that is on the order of tens of megabytes in the worker.
- Database: one insert per night, one delete for reports past 90 days. The admin list reads by the `started_at desc` index.
- It runs at 03:17 server time under a lock, so two workers never run it at once.
