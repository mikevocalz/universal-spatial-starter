# 12. Medusa backend: its own database, Redis in production, a server and a worker

Date: 2026-11-29

## Status

Accepted (owner decision, 2026-11-29). Medusa is pinned to its newest stable release, 2.23.1, and self-hosted as a server and a worker with its own database in the same Neon project as Payload.

Decision 3 (Redis in production) is superseded by [ADR 0013](0013-medusa-on-postgres-only.md): Medusa runs on Postgres only, with no Redis in any environment. The rest of this record stands.

## Context

Commerce moves to Medusa: products, prices, stock, carts, orders and payments. Payload keeps content and identity. Medusa 2.23.1 runs on Postgres alone in development, with in-memory stand-ins for its infrastructure modules. Its deployment guide lists what production adds ([deployment guide](https://docs.medusajs.com/learn/deployment/general)):

- A Redis-backed session store ([`projectConfig.redisUrl`](https://docs.medusajs.com/learn/configurations/medusa-config#redisurl)), plus Redis modules for:
  - the event bus ([event bus](https://docs.medusajs.com/resources/infrastructure-modules/event/redis));
  - the workflow engine ([workflow engine](https://docs.medusajs.com/resources/infrastructure-modules/workflow-engine/redis));
  - locking ([locking](https://docs.medusajs.com/resources/infrastructure-modules/locking/redis));
  - caching ([caching](https://docs.medusajs.com/resources/infrastructure-modules/caching/providers/redis)).
- Separate `server` and `worker` processes ([worker mode](https://docs.medusajs.com/learn/production/worker-mode)).
- A production file provider such as S3 ([S3 file provider](https://docs.medusajs.com/resources/infrastructure-modules/file/s3)), because the local provider writes to the instance's disk.
- Real `JWT_SECRET` and `COOKIE_SECRET`, and explicit CORS origins.

## Decision

1. **`apps/medusa` is a workspace app** on Medusa 2.23.1. Every `@medusajs/*` package is pinned exactly in the catalog and moves together.
2. **Medusa's own database.**
   - `DATABASE_URL` in `apps/medusa/.env` names a database that is never Payload's.
   - In production it is a separate database in the same Neon project as Payload, on the pooled host, with migrations run over the direct host.
   - The schema changes only through `medusa db:migrate`.
   - The variable is server-only, and no `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name may hold it. The storefronts get publishable keys (`pk_…`), which Medusa designs to be public.
3. **Redis in production.** *Superseded by ADR 0013.*
   - When `REDIS_URL` is set, `medusa-config.ts` sets `projectConfig.redisUrl` and registers the Redis event bus, the workflow engine, locking (`locking-redis`) and caching (`caching-redis`).
   - Production refuses to start without `REDIS_URL` (`apps/medusa/src/env.ts`).
   - Development and the integration tests run on the in-memory defaults.
4. **Two processes in production.**
   - One deployment runs with `MEDUSA_WORKER_MODE=server` and serves the API and the admin.
   - Another runs with `MEDUSA_WORKER_MODE=worker`, runs subscribers, scheduled jobs and the Medusa-to-Payload product sync workflows, and builds no admin. `admin.disable` is on whenever the mode is `worker`.
   - Both run the same build and share one database and one Redis.
   - Medusa 2.23's BullMQ 6 requires deploying both instances together ([v2.23.0 release notes](https://github.com/medusajs/medusa/releases/tag/v2.23.0)).
5. **Secrets.**
   - Production refuses to start without `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS` and `AUTH_CORS`, or with Medusa's development default secret.
   - The same rules apply to any process whose `DATABASE_URL` is not on the local machine, whatever `NODE_ENV` says. A deploy that forgets `NODE_ENV=production` therefore cannot sign JWTs with the public default secret.
6. **Payments.**
   - Stripe (`pp_stripe_stripe`) is registered only when `STRIPE_API_KEY` is set. It accepts only `sk_test_` and `rk_test_` keys unless `STRIPE_LIVE_MODE=true`.
   - Payments authorise at checkout and capture later (`capture: false`; capture on shipment comes with the commerce setup).
   - The system provider (`pp_system_default`) completes a cart without taking money. The payment module registers it whatever the config says, so two guards keep it out of real checkouts:
     - The seed leaves it off the region in production and against any remote database (`apps/medusa/src/payment-providers.ts`).
     - A store middleware refuses a payment session on it in the same cases, even if staff add it back in the admin (`apps/medusa/src/api/system-payment-guard.ts`).
   - Production Stripe requires `STRIPE_WEBHOOK_SECRET`.
7. **File storage is deferred to the product sync.**
   - Medusa holds no media in its first build. Product media lives in Payload and Bunny ([ADR 0011](0011-neon-and-bunny-media.md)).
   - The first Medusa file need is the product sync's catalog seed, which decides between the S3 provider against Bunny's S3-compatible endpoint and keeping image URLs that point at Bunny, which needs no Medusa file provider at all.
   - Until then the local provider runs in development only.
8. **Admin sign-in** is Medusa's own invite-only accounts (decision 4). SSO through Better Auth waits for the Better Auth session provider.

## Alternatives considered

- **Medusa Cloud.** Cloud manages the database and Redis and asks projects not to set `databaseUrl` or `redisUrl`. This project puts the database on Neon next to Payload's, and the rest of the stack is self-hosted. Rejected for now (decision 5). It stays the path if the owner moves hosting.
- **One `shared` process in production.** It is simpler, but subscribers, the product sync and nightly jobs would share CPU with checkout requests, and the admin build would ship on the instance that runs jobs. Rejected.
- **Running without Redis in production.** With Medusa's in-memory defaults, sessions, locks and workflow state would live in one process's memory, so a restart drops them and a second instance cannot share them. Rejected here; ADR 0013 removes Redis by moving that state to Postgres instead.

## Consequences

- ~~Production Medusa needs a Redis host, which the owner provisions.~~ Withdrawn by ADR 0013.
- Historical (first build): a local boot with Redis connected all four modules and the session store. Since ADR 0013 the CI `medusa` job has a `postgres:18` service only.
- NOT VERIFIED: the split `server` and `worker` deployment, and S3. Neither has run outside a single development process.
- Stripe stays NOT VERIFIED until the owner sets a test key.
