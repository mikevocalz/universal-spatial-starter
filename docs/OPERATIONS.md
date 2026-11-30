# Operations

How ATELIER runs once it is deployed: what talks to what, which variables and secrets each service holds, how both databases are backed up, and what to do when the sync, a webhook or sign-in breaks. [Deployment](DEPLOYMENT.md) covers getting each service onto its host; this page covers keeping it running.

Nothing here has been run against a deployed environment yet. Commands follow the config in the repo and the Neon and Medusa docs linked beside them.

## Topology

| Service | Code | Host | Database | Talks to |
| --- | --- | --- | --- | --- |
| Storefront and Payload API | `apps/web` (Next.js), serving Payload and Better Auth at `/payload-api` | Vercel project 1 | Neon branch per environment, `payload` schema | Medusa store API (prices, stock, cart), Bunny (media), Resend (mail) |
| Payload admin | `apps/admin-vite` | Vercel project 2 | The same Neon branch as the storefront | Its own `/payload-api`, Medusa admin API for the price and stock panel |
| Medusa server | `apps/medusa`, `MEDUSA_WORKER_MODE=server` | A Node host | Medusa's own database in the same Neon project, never Payload's | Better Auth JWKS on the storefront (customer sign-in), Stripe |
| Medusa worker | The same build, `MEDUSA_WORKER_MODE=worker`, `MEDUSA_DISABLE_ADMIN=true` | The same Node host, second process | Medusa's database | Payload REST as a service account (product sync and the nightly reconcile), Stripe |
| Native apps | `apps/mobile` | App Store, Google Play, Quest and PICO stores (EAS) | None | The storefront origin (`EXPO_PUBLIC_APP_URL`) for sign-in and content, Medusa store API |

There is no Redis, Valkey or Upstash in this stack. Medusa keeps its event bus (pg-boss), workflow engine, locking and cache in its own Postgres database ([ADR 0013](adr/0013-medusa-on-postgres-only.md)); connection counts, queues and their recovery are in the [Medusa on Postgres runbook](runbooks/medusa-postgres.md).

Data ownership is the one in [ADR 0012](adr/0012-medusa-backend.md): Medusa owns products, prices, stock, carts, orders and payments; Payload owns copy, photographs, materials and 3D models, keyed by `medusaId`. The sync only ever writes Medusa's facts into Payload, never the other way.

### Jobs on the Medusa worker

| Job | File | Schedule | What it does |
| --- | --- | --- | --- |
| `reconcile-payload` | `apps/medusa/src/jobs/reconcile-payload.ts` | `17 3 * * *` (server time) | Compares every Medusa product with Payload's documents and stores a report. Reads only; deletes and rewrites nothing |
| `release-expired-delivery-holds` | `apps/medusa/src/jobs/release-expired-delivery-holds.ts` | Every 5 minutes | Marks lapsed white-glove slot holds as released |
| `cancel-expired-authorizations` | `apps/medusa/src/jobs/cancel-expired-authorizations.ts` | Hourly (`0 * * * *`) | Cancels payment authorisations that ran out |

### The nightly reconcile report

Each run writes one row to `payload_reconcile_report` in Medusa's database. `pnpm --filter medusa db:migrate` creates the table through the migration script `apps/medusa/src/migration-scripts/payload-reconcile-report.ts`. A report has one of four states:

| State | Meaning |
| --- | --- |
| `succeeded` | Both catalogs match |
| `drift` | At least one finding (below) |
| `failed` | The run stopped, usually because Payload did not answer. `error` says why |
| `not_configured` | `PAYLOAD_SERVER_URL` or `PAYLOAD_API_KEY` is unset on the worker |

Findings, each with the ids needed to look it up:

- `missing_in_payload`: a Medusa product with no Payload document.
- `orphaned_in_payload`: a Payload document whose `medusaId` Medusa no longer has, or one with no `medusaId` at all.
- `variant_mismatch`: both exist, but Payload's variant rows are missing a Medusa variant, carry one Medusa no longer has, or hold a different title.

Admins read reports in Medusa Admin under Settings → Payload → Nightly check, or over the admin API (any signed-in Medusa admin; there is no write route):

```bash
curl -H "Authorization: Bearer <admin token>" "$MEDUSA_BACKEND_URL/admin/payload/reconcile?limit=30"
curl -H "Authorization: Bearer <admin token>" "$MEDUSA_BACKEND_URL/admin/payload/reconcile/<report id>"
```

One run happens at a time: the run takes a Locking Module lock for up to 30 minutes, and a second run (another worker, or `pnpm --filter medusa reconcile` during the nightly run) skips without writing. The lock is the Postgres locking provider's (`src/modules/locking-postgres`), so it holds across every Medusa process. Each run needs `pnpm --filter medusa db:migrate` to have created the table; without it the job logs that it could not store its report.

A report stores up to 1,000 findings (`truncated` is true past that; the counts are always complete), and each finding lists at most 50 variant ids. Error text is stored with credentials in URLs and Authorization values redacted. Reports older than 90 days are pruned when a new one is written. Only report rows are pruned; the job never touches a product, variant or document.

## Variables and secrets

Every variable, with its default, is in the templates: [`.env.example`](../.env.example), [`.env.staging.example`](../.env.staging.example) and [`.env.production.example`](../.env.production.example) for the storefront, admin and Payload; [`apps/medusa/.env.example`](../apps/medusa/.env.example) for Medusa. [Environments](ENVIRONMENT.md) explains each group. The secrets, and where each one lives:

| Secret | Held by | Where to set it | Rotating it |
| --- | --- | --- | --- |
| Payload `DATABASE_URL` (Neon pooled string) | `apps/web`, `apps/admin-vite` | Vercel, both projects, marked Sensitive | Reset the Neon role password, update both projects, redeploy |
| Medusa `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (Neon pooled and direct strings, Medusa's database) | Medusa server and worker | The Node host's secret store | Reset the role password, update both processes together |
| `PAYLOAD_SECRET` | `apps/web`, `apps/admin-vite` | Vercel | Signs Payload's own tokens; changing it signs out Payload admin sessions |
| `BETTER_AUTH_SECRET` | `apps/web`, `apps/admin-vite` | Vercel | Changing it ends every customer session |
| `JWT_SECRET`, `COOKIE_SECRET` | Medusa server and worker | Node host | Changing them signs out Medusa Admin staff |
| `PAYLOAD_API_KEY` (a Payload service account's key) | Medusa worker and server | Node host | Payload admin → Settings → Service accounts: issue a new key, set it on Medusa, restart both processes, then revoke the old one |
| `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` | Medusa (payments) | Node host | Roll the key in the Stripe dashboard; a new webhook endpoint gets a new `whsec_` secret |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOKS_SIGNING_SECRET` | `apps/web`, `apps/admin-vite` (Stripe customers, [ADR 0015](adr/0015-commerce-and-stripe-boundary.md)) | Vercel | The same Stripe account as Medusa's key, but its own key and its own endpoint secret |
| `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_HEADER` (planned; no code reads them yet) | `apps/web` | Vercel | See [RevenueCat setup](billing/revenuecat.md) |
| `BUNNY_STORAGE_PASSWORD`, `RESEND_API_KEY`, Apple and Google client secrets | `apps/web`, `apps/admin-vite` | Vercel | In each provider's dashboard |
| `SENTRY_AUTH_TOKEN` | Builds only | Vercel and EAS secrets | [Sentry setup](observability/sentry.md) |

Public values (`NEXT_PUBLIC_*`, `EXPO_PUBLIC_*`, Medusa's `pk_` publishable key) are not secrets and ship in the clients. Payload refuses to start when a server-only value sits under a public name.

Each environment gets its own value of every secret. Staging never shares one with production.

## Backups

Both databases are Postgres in one Neon project: Payload's on that environment's branch, Medusa's as a separate database. Neon keeps a history of every branch for its restore window, which depends on the plan ([instant restore](https://neon.com/docs/introduction/branch-restore)). That history is the first line of recovery; a nightly dump to storage you control is the second, because it survives the Neon project being deleted.

### Restore window

Set the project's history retention to the longest your plan allows (Neon console → Project settings → Storage). Check it before launch and after any plan change.

### Point-in-time recovery

To undo a bad write or a bad migration, restore to just before it. Do it on a new branch first, check the data, then promote:

1. Neon console → Branches → the production branch → Restore, or create a branch from a past point in time ([branch restore](https://neon.com/docs/guides/branch-restore)).
2. Point a staging deployment at the new branch's connection string and check what you need.
3. Restore the production branch in place (Neon keeps the replaced state as a backup branch), or move production's connection strings to the new branch.

Medusa's database lives on the same branch as Payload's, so one restore moves both to the same moment. That keeps `medusaId` links and `metadata.payload_id` in step. Run the reconcile by hand after any restore (see below) and fix the drift it reports with a full sync.

### Nightly dumps

Run from a machine or CI job that holds the direct (non-pooled) connection strings, never the pooler, because `pg_dump` needs a session:

```bash
pg_dump --format=custom --no-owner --file=payload-$(date +%F).dump "$PAYLOAD_DIRECT_DATABASE_URL"
pg_dump --format=custom --no-owner --file=medusa-$(date +%F).dump "$MEDUSA_DIRECT_DATABASE_URL"
```

Use a `pg_dump` at least as new as the server (Postgres 18 here). Keep the files encrypted in a bucket with its own credentials and a lifecycle rule (30 daily, 12 monthly is a reasonable start). Test a restore into a scratch database at least once a quarter:

```bash
createdb atelier_restore_check
pg_restore --no-owner --dbname=atelier_restore_check payload-YYYY-MM-DD.dump
```

## Runbooks

- [Product sync failure](runbooks/payload-sync-failure.md): Medusa changes do not reach Payload, or the nightly report shows drift.
- [Webhook failure](runbooks/webhook-failure.md): Stripe or RevenueCat events are refused or not arriving.
- [Identity failure](runbooks/identity-failure.md): customers cannot sign in to Medusa, or staff cannot reach either admin.

### Run the reconcile by hand

After a restore, a Payload outage or a bulk import, run the check without waiting for the night. With that environment's variables in `apps/medusa/.env` (or the process environment):

```bash
pnpm --filter medusa reconcile
```

It writes a report like the nightly job and prints its id and state.

[Back to the docs index](README.md)
