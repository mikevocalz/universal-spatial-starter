# 13. Medusa on Postgres only: no Redis in any environment

Date: 2026-11-29

## Status

Accepted. Replaces decision 3 of [ADR 0012](0012-medusa-backend.md) ("Redis in production") and the owner action to provision Redis that came with it. The rest of ADR 0012 stands. The nine checks that prove it are under [Verification](#verification).

## Context

The owner requires that Medusa run without Redis in development, staging and production, and that nothing Redis-compatible (Valkey, Upstash, KeyDB, Dragonfly) stand in for it. Medusa stays the commerce engine with all of its commerce: products, variants, carts, inventory, checkout, orders, discounts, shipping, refunds and fulfillment. Payload v4 stays the CMS.

Medusa 2.23.1 ships its infrastructure modules in two kinds (`@medusajs/utils` `dist/common/define-config.js`, `defaultModules`):

- in-memory defaults (`event-bus-local`, `workflow-engine-inmemory`, `cache-inmemory`, the locking module's in-memory provider), which keep state in one process, so a restart loses it and a second instance never sees it;
- Redis modules (`event-bus-redis`, `workflow-engine-redis`, `caching-redis`, `locking-redis`), and a Redis or DynamoDB session store.

One Postgres-backed piece is official: the locking provider `@medusajs/locking-postgres` (`@medusajs/medusa/locking-postgres`, `dist/services/advisory-lock.js`, `PostgresAdvisoryLockProvider`, identifier `locking-postgres`). Medusa documents it at https://docs.medusajs.com/resources/infrastructure-modules/locking/postgres.

## Decision

Every infrastructure module runs on Postgres, in Medusa's own Neon database, in every environment.

| Medusa module | Here | Contract (from the 2.23.1 install) | Modelled on |
| --- | --- | --- | --- |
| Event bus (`Modules.EVENT_BUS`) | `apps/medusa/src/modules/event-bus-postgres` | `AbstractEventBusModuleService` (`@medusajs/utils` `dist/event-bus/index.d.ts`), so `IEventBusModuleService` (`@medusajs/types` `dist/event-bus/event-bus-module.d.ts`) | `RedisEventBusService` (`@medusajs/event-bus-redis` `dist/services/event-bus-redis.js`) |
| Workflow engine (`Modules.WORKFLOW_ENGINE`) | `apps/medusa/src/modules/workflow-engine-postgres` | Medusa's `WorkflowsModuleService` (`IWorkflowEngineService`, `@medusajs/types` `dist/workflows-sdk/service.d.ts`) and `WorkflowOrchestratorService`, unchanged, over `PostgresDistributedTransactionStorage`, which implements `IDistributedTransactionStorage` and `IDistributedSchedulerStorage` (`@medusajs/orchestration` `dist/transaction/datastore/abstract-storage.d.ts`) | `RedisDistributedTransactionStorage` (`@medusajs/workflow-engine-redis` `dist/utils/workflow-orchestrator-storage.js`) |
| Locking (`Modules.LOCKING`) | `@medusajs/medusa/locking` with the provider `apps/medusa/src/modules/locking-postgres` | `ILockingProvider` (`@medusajs/types` `dist/locking/index.d.ts`) | The official `PostgresAdvisoryLockProvider`, subclassed to reclaim expired rows |
| Caching (`Modules.CACHING`) | `@medusajs/medusa/caching`, memory provider off, provider `apps/medusa/src/modules/caching-postgres` | `ICachingProviderService` (`@medusajs/types` `dist/caching/index.d.ts`) | `MemoryCachingProvider` (`@medusajs/caching` `dist/providers/memory-cache.js`) and `caching-redis` |
| Cache (`Modules.CACHE`) | `apps/medusa/src/modules/cache-postgres` | `ICacheService` (`@medusajs/types` `dist/cache/service.d.ts`) | `InMemoryCacheService` (`@medusajs/cache-inmemory`) |

1. **Jobs are pg-boss** (12.40.0, schema `medusa_jobs`), chosen over Graphile Worker (see [Alternatives considered](#alternatives-considered)). Queues: `medusa-events` with dead-letter queue `medusa-events-failed`, `medusa-workflows` (retries and timeouts), `medusa-workflows-jobs` (scheduled workflows). A worker that stops heartbeating for `MEDUSA_JOB_HEARTBEAT_SECONDS` loses its job to another worker.
2. **Durable state is in tables**, in schema `medusa_infra`: workflow checkpoints and leases, schedules, staged event groups, completed subscribers, cache entries. Medusa's `workflow_execution` and `locking` tables stay in `public`.
3. **LISTEN/NOTIFY carries workflow notifications between instances** (the Redis engine's pub/sub), on one direct connection per process (`DATABASE_URL_UNPOOLED`). It carries nothing durable.
4. **No cookie sessions.** Staff and customers use bearer JWTs; Medusa Admin is built with `ADMIN_AUTH_TYPE=jwt`, and `POST /auth/session` is refused outside local development, because Medusa would keep that cookie session in one process's memory.
5. **No in-memory module anywhere.** `assertPostgresInfrastructure` refuses to boot a config that would fall back to one, or that names a Redis module.
6. **Processes**: one `worker` and one or more `server` processes, as ADR 0012 decision 4, sharing one database.

## Alternatives considered

- **Redis, or a Redis-compatible service.** Ruled out by the owner.
- **Medusa's in-memory modules.** State in one process: a restart drops queued events and running workflows, and a second instance shares no locks. Not production-ready, so not used in any environment.
- **Graphile Worker** for jobs: fixed backoff, no dead-letter queue, LISTEN-centred.
- **Writing the workflow orchestrator from scratch.** Medusa's own orchestrator only needs a storage and a publisher/subscriber; replacing those two is a smaller and safer change than rewriting 660 lines of transaction logic.

## Consequences

- Production Medusa needs only Postgres: `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct). No Redis variable exists.
- Connection budget per process: `MEDUSA_DB_POOL_MAX` + `MEDUSA_INFRA_POOL_MAX` + 1, sized against Neon in [the runbook](../runbooks/medusa-postgres.md).
- Event and workflow-job latency is pg-boss's polling interval (0.5 s) rather than BullMQ's push.
- A cache read is a database round trip.
- Staff JWTs cannot be revoked before they expire, so `MEDUSA_JWT_EXPIRES_IN` defaults to 8 hours instead of Medusa's 1 day. Instant revocation would need a denylist of `auth_identity_id`s checked in an admin middleware; none is built.
- Medusa logs "redisUrl not found. A fake redis instance will be used." at boot (`@medusajs/framework` `dist/config/config.js`). The message is Medusa's; no Redis client is created by this app's modules, and the CI job checks that nothing answers on port 6379.

## Verification

Nine production checks prove this decision. Each is a `describe` block in `apps/medusa/integration-tests/infra/postgres-only.spec.ts`, numbered like the list below. The suite starts three real `medusa start` processes on one fresh database: servers A and B (`MEDUSA_WORKER_MODE=server`) and worker W (`MEDUSA_WORKER_MODE=worker`). It kills them with SIGKILL where a test says so. The blocks run in order, because later ones restart processes the earlier ones started.

Run it locally against a Postgres server that can create databases, with nothing listening on port 6379 and ports 9411, 9412 and 9413 free:

```bash
DB_HOST=localhost DB_PORT=5432 DB_USERNAME=<user> DB_PASSWORD=<password> pnpm --filter medusa test:infra
```

The CI `medusa` job (`.github/workflows/ci.yml`) runs the same command against a `postgres:18` service, after a step that fails the job if anything answers on 6379 or any `REDIS_*` or `CACHE_REDIS_*` variable is set.

| # | Check | Test (`describe › it`) | What it proves |
| --- | --- | --- | --- |
| 1 | Concurrent checkout and inventory protection | `1. concurrent checkout and inventory protection › sells the last unit exactly once when six carts complete at once across two servers` | Six carts for the last unit complete at once, three on A and three on B. Exactly one becomes an order, and the inventory level ends at stocked 1, reserved 1. The lock is Medusa's Postgres provider (`pg_advisory_xact_lock`) inside `reserveInventoryStep` |
| 2 | Payment and webhook idempotency | `2. payment and webhook idempotency › completes the cart once for a signed Stripe webhook and changes nothing when it is replayed` | A `payment_intent.amount_capturable_updated` event, signed with a secret generated for the run, completes the cart through Medusa's own route, subscriber and `processPaymentWorkflow`. Two replays leave the order, its payment and the payment session unchanged. Stripe's API is never called: the session is the system provider's |
| 3 | Persistent event delivery | `3. persistent event delivery › delivers an event emitted while no worker runs, once one starts` and `› redelivers an event whose worker was killed while handling it` | With W down, an event emitted on A waits in `medusa_jobs.job` as `created` and is delivered once W starts. An event whose subscriber is mid-way when W dies is delivered again after the heartbeat window and completes once |
| 4 | A failed workflow recovers and compensates | `4. a failed workflow recovers and compensates › resumes a workflow after its processes were killed, through its persisted retry job` and `› compensates a workflow whose process was killed mid-step, leaving no half state` | A failed step's retry is a pg-boss job that survives A and W being killed and runs on W after the restart; the workflow ends `done`. When A dies inside an async step with a 5-second timeout, the timeout job runs on W, compensates the first step and the execution ends `reverted` or `failed` |
| 5 | Background job retries | `5. background job retries › retries a failing subscriber with backoff, then dead-letters the event`, and the `5b. scheduled jobs` block | A subscriber that always fails runs three times, at least a second apart, then its event ends `failed` with a copy in `medusa-events-failed`; no fourth run. `5b` checks that `cancel-expired-authorizations` and `release-expired-delivery-holds` are registered with a queued next run, and that an interval job runs once per slot on W through a W restart |
| 6 | Multi-instance | `6. multi-instance: two servers and a worker share events, locks, workflows and cache › runs one lock holder at a time across both servers`, `› finishes a workflow on the worker and tells the server that started it`, `› shares cache entries and their invalidation between the servers` | Two `execute()` holders of one key on A and B never overlap. A workflow started on A finishes on W, and A hears of it over LISTEN/NOTIFY. Cache entries set on one server are read, cleared and tag-cleared from the other. Checks 3 and 8 also emit on A and B and handle on W |
| 7 | Restart recovery | `7. restart recovery › frees an execute() lock the moment its holder dies`, `› lets another owner take an acquire() lock once its dead holder's expiry passes`, `› keeps cache entries across a restart` | An `execute()` lock frees when its process dies, because its transaction ends. A dead owner's `acquire()` lock is taken by another owner once its expiry passes (`apps/medusa/src/modules/locking-postgres` reclaims expired rows). Cache entries survive a restart. Checks 3, 4, 5 and 9 restart processes too |
| 8 | Connection pooling | `8. connection pooling › stays within the configured pools under load` | Under 300 concurrent requests across A and B, with `pg_stat_activity` sampled every 100 ms, connections never exceed `3 × (4 + 4 + 1)`: per process `MEDUSA_DB_POOL_MAX` (4 in the test) + `MEDUSA_INFRA_POOL_MAX` (4) + one LISTEN connection. Every event emitted under load is still delivered |
| 9 | Auth and session persistence | `9. auth and session persistence › keeps a staff token valid across a server restart and on the other server` | A staff token from `POST /auth/user/emailpass` on A still works on A after a restart, and on B. Sessions are bearer JWTs over identities in Postgres, not server-side session rows |

What the suite does not prove:

- A webhook from a real Stripe account (check 2 signs its own event).
- Neon's pooler. Check 8 measures this app's pools; [the runbook](../runbooks/medusa-postgres.md) sizes Neon from its published limits.
- Recovery of a synchronous step whose process dies. Medusa persists step timeouts only for async steps (`@medusajs/orchestration` `scheduleStepTimeout`), so such a step stays `invoking` until something else resumes it, with Redis or without.

The `medusa` CI job also boots a real server after the suite: `db:migrate`, `seed` twice (the second run must create nothing), `medusa develop`, a check that every seeded event went through the `medusa-events` queue in Postgres, and probes of `/health`, the admin at `/app` and the Store API's regions.
