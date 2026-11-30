# Runbook: product sync failure

The Medusa worker copies each product, variant and option change into Payload as it happens (`apps/medusa/src/subscribers/payload-*-sync.ts`, workflow `sync-products-to-payload`). When that fails, Payload shows stale or missing products: a new product has no page, a deleted one still shows, or a variant is missing from the configurator.

## Signs

- The nightly reconcile report (Medusa Admin → Settings → Payload → Nightly check) is `drift` or `failed`.
- Settings → Payload shows the last full sync as "Finished with problems" or "Stopped", with the products that failed.
- Worker logs carry `payload-sync:` errors, or `Payload is unreachable` / `Payload answered 4xx|5xx`.
- The product widget in Medusa Admin says the product is not synced.

## Check, in order

1. **Is Payload up?** `curl -sS -o /dev/null -w '%{http_code}\n' "$PAYLOAD_SERVER_URL/auth/ok"` from the worker's network should print `200`. A timeout or 5xx means the storefront deployment or its Neon branch is down; fix that first (Vercel deployment logs, Neon status).
2. **Is the worker configured?** The worker needs `PAYLOAD_SERVER_URL` (ending in `/payload-api`) and `PAYLOAD_API_KEY`. A report in state `not_configured` means one is missing on the process that runs jobs. Check the worker, not only the server.
3. **Is the key still valid?** `Payload answered 401` or `403` means the service account's key was revoked or the account lost access. In the Payload admin, open Settings → Service accounts, check the account is enabled, and issue a new key. Set it on both Medusa processes and restart them.
4. **Is it one product?** A `400` naming a field, or `Refusing to sync`, means that product's data is the problem (for example a handle another Payload document already uses). The failure list on Settings → Payload names the product. Fix the data in the admin that owns it ([merchant guide](../MERCHANT-GUIDE.md)).
5. **Is the worker running at all?** No `payload-sync` lines and no nightly report for a day means the worker process is down or was started with `MEDUSA_WORKER_MODE=server`. Subscribers and jobs run only in `worker` or `shared` mode.

## Fix

Once the cause is gone, press **Sync now** in Medusa Admin → Settings → Payload. The full sync compares every product and writes only what differs, so it is safe to repeat. Then run the reconcile to confirm:

```bash
pnpm --filter medusa reconcile
```

A `succeeded` report means both catalogs match. Anything left is listed by id:

| Finding | What to do |
| --- | --- |
| `missing_in_payload` | Sync now creates the document. If it reappears, the product's own sync is failing; see step 4 |
| `orphaned_in_payload` with a `medusa_id` | The Medusa product was deleted while Payload was down. Sync now removes the document |
| `orphaned_in_payload` with no `medusa_id` | A document made in Payload by hand or by `seed --standalone`. Sync never removes these. Link it (same handle as a Medusa product, then Sync now) or delete it in the Payload admin |
| `variant_mismatch` | Sync now rewrites the variant rows from Medusa |

The reconcile never fixes anything itself. It reports only, so an empty Payload (a bad restore, a wrong `PAYLOAD_SERVER_URL`) can never cascade into deletes.

## After

If Payload was down for long, check the storefront's product pages for the products in the report. Write down the cause and the report ids in the incident notes.

[Operations](../OPERATIONS.md)
