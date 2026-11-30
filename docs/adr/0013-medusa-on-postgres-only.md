# 13. Medusa on Postgres only: no Redis in any environment

Date: 2026-11-29

## Status

Accepted. Replaces decision 3 of [ADR 0012](0012-medusa-backend.md) ("Redis in production") and its owner action O4. The rest of ADR 0012 stands. Decisions are in [docs/evidence/NOREDIS/DECISIONS.md](../evidence/NOREDIS/DECISIONS.md); the test evidence is in [VERIFICATION.md](../evidence/NOREDIS/VERIFICATION.md).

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
| Locking (`Modules.LOCKING`) | `@medusajs/medusa/locking` with the provider `apps/medusa/src/modules/locking-postgres` | `ILockingProvider` (`@medusajs/types` `dist/locking/index.d.ts`) | The official `PostgresAdvisoryLockProvider`, subclassed to reclaim expired rows (decision N5) |
| Caching (`Modules.CACHING`) | `@medusajs/medusa/caching`, memory provider off, provider `apps/medusa/src/modules/caching-postgres` | `ICachingProviderService` (`@medusajs/types` `dist/caching/index.d.ts`) | `MemoryCachingProvider` (`@medusajs/caching` `dist/providers/memory-cache.js`) and `caching-redis` |
| Cache (`Modules.CACHE`) | `apps/medusa/src/modules/cache-postgres` | `ICacheService` (`@medusajs/types` `dist/cache/service.d.ts`) | `InMemoryCacheService` (`@medusajs/cache-inmemory`) |

1. **Jobs are pg-boss** (12.40.0, schema `medusa_jobs`), chosen over Graphile Worker in [JOB-QUEUE-EVALUATION.md](../evidence/NOREDIS/JOB-QUEUE-EVALUATION.md). Queues: `medusa-events` with dead-letter queue `medusa-events-failed`, `medusa-workflows` (retries and timeouts), `medusa-workflows-jobs` (scheduled workflows). A worker that stops heartbeating for `MEDUSA_JOB_HEARTBEAT_SECONDS` loses its job to another worker.
2. **Durable state is in tables**, in schema `medusa_infra`: workflow checkpoints and leases, schedules, staged event groups, completed subscribers, cache entries. Medusa's `workflow_execution` and `locking` tables stay in `public`.
3. **LISTEN/NOTIFY carries workflow notifications between instances** (the Redis engine's pub/sub), on one direct connection per process (`DATABASE_URL_UNPOOLED`). It carries nothing durable.
4. **No cookie sessions.** Staff and customers use bearer JWTs; Medusa Admin is built with `ADMIN_AUTH_TYPE=jwt`, and `POST /auth/session` is refused outside local development (decision N7).
5. **No in-memory module anywhere.** `assertPostgresInfrastructure` refuses to boot a config that would fall back to one, or that names a Redis module (decision N4).
6. **Processes**: one `worker` and one or more `server` processes, as ADR 0012 decision 4, sharing one database.

## Alternatives considered

- **Redis, or a Redis-compatible service.** Ruled out by the owner.
- **Medusa's in-memory modules.** State in one process: a restart drops queued events and running workflows, and a second instance shares no locks. Not production-ready, so not used in any environment.
- **Graphile Worker** for jobs: fixed backoff, no dead-letter queue, LISTEN-centred. See the evaluation.
- **Writing the workflow orchestrator from scratch.** Medusa's own orchestrator only needs a storage and a publisher/subscriber; replacing those two is a smaller and safer change than rewriting 660 lines of transaction logic.

## Consequences

- Production Medusa needs only Postgres: `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct). No Redis variable exists.
- Connection budget per process: `MEDUSA_DB_POOL_MAX` + `MEDUSA_INFRA_POOL_MAX` + 1, sized against Neon in [the runbook](../runbooks/medusa-postgres.md).
- Event and workflow-job latency is pg-boss's polling interval (0.5 s) rather than BullMQ's push.
- A cache read is a database round trip.
- Staff JWTs cannot be revoked before they expire (follow-up F2 in DECISIONS.md).
- Medusa logs "redisUrl not found. A fake redis instance will be used." at boot (`@medusajs/framework` `dist/config/config.js`). The message is Medusa's; no Redis client is created by this app's modules, and the CI job checks that nothing answers on port 6379.
