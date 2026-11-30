# Medusa on Postgres: connections, queues and recovery

How the Postgres-only Medusa ([ADR 0013](../adr/0013-medusa-on-postgres-only.md)) uses its database, and what to do when something is stuck. There is no Redis to run, size or monitor.

## Connections per process

| Connection | Setting | Default | URL |
| --- | --- | --- | --- |
| Medusa's own knex pool (every module's queries) | `MEDUSA_DB_POOL_MAX` | 10 | `DATABASE_URL` (pooled) |
| Infrastructure pool: event bus, workflow storage, pg-boss, caches | `MEDUSA_INFRA_POOL_MAX` | 8 | `DATABASE_URL` (pooled) |
| LISTEN/NOTIFY for workflow notifications | one per process | 1 | `DATABASE_URL_UNPOOLED` (direct) |

So one process opens at most `MEDUSA_DB_POOL_MAX + MEDUSA_INFRA_POOL_MAX + 1` connections, 19 with the defaults. One worker process runs at most 4 event subscribers and 3 jobs per workflow queue at once. A subscriber can hold one of Medusa's pooled connections for a whole Locking Module `execute()`, so those counts stay below `MEDUSA_DB_POOL_MAX`; raise them together, never one without the other. The infrastructure pool (8) covers the job bookkeeping, the sweeper and polling. Verification item 8 holds three processes to `3 × (4 + 4 + 1)` under 300 concurrent requests and checks `pg_stat_activity`.

### Against Neon

Neon's pooler is PgBouncer in transaction mode. It accepts 10,000 client connections and opens at most `default_pool_size` (90% of `max_connections`) server connections per role and database ([Neon connection pooling](https://neon.com/docs/connect/connection-pooling)). `max_connections` follows compute size: 112 at 0.25 CU, 225 at 0.5 CU, 450 at 1 CU, 901 at 2 CU, with 7 reserved for Neon.

- The pooled connections (the first two rows) count against the pooler, not directly against `max_connections`; the pooler multiplexes them. Each process's peak is still a useful budget: keep `processes × (MEDUSA_DB_POOL_MAX + MEDUSA_INFRA_POOL_MAX)` under `default_pool_size`, or requests queue at the pooler and fail after `query_wait_timeout` (120 s).
- The LISTEN connections are direct, one per process, and count against `max_connections` minus 7.

| Deployment | Pooled peak (defaults) | Direct | Smallest compute that fits |
| --- | --- | --- | --- |
| 1 server + 1 worker | 36 | 2 | 0.25 CU (pool size 100) |
| 3 servers + 1 worker | 72 | 4 | 0.25 CU |
| 6 servers + 2 workers | 144 | 8 | 0.5 CU (pool size 202) |

Payload runs in the same Neon project but on its own database, so it gets its own pooler pool (per role and database) and shares only `max_connections`.

### Why LISTEN needs the direct host

PgBouncer in transaction mode hands the server connection back after each transaction, so a LISTEN would be lost. Neon lists LISTEN and NOTIFY among the statements its pooler does not support. `src/env.ts` refuses to start production when `DATABASE_URL` is a `-pooler` host and `DATABASE_URL_UNPOOLED` is unset; `src/infra/postgres/config.ts` refuses the same in strict mode. Locks are transaction-scoped (`pg_advisory_xact_lock`) and schema migrations take a transaction-level advisory lock, so both work through the pooler.

Polling: each queue is polled every 0.5 s by every worker process (pg-boss's LISTEN wakeups are not used; follow-up F3). That keeps a Neon compute from scaling to zero while a worker runs; budget for an always-on compute.

## Queues (pg-boss, schema `medusa_jobs`)

| Queue | What | Retries | After the last attempt |
| --- | --- | --- | --- |
| `medusa-events` | One job per event with subscribers | Medusa's `attempts` (default 3 here) with exponential backoff from 2 s, plus one retry kept for a dead worker | Moved to `medusa-events-failed` |
| `medusa-events-failed` | Dead-lettered events, kept 7 days (payloads can hold reset and invite tokens) | none | stays for inspection |
| `medusa-workflows` | Workflow step retries, step and transaction timeouts | 2, backoff from 1 s | `failed` |
| `medusa-workflows-jobs` | Scheduled workflows (`src/jobs`) | none: the next run is queued before each run starts | `failed` |

A worker heartbeats every `MEDUSA_JOB_HEARTBEAT_SECONDS / 2`; if it stops for `MEDUSA_JOB_HEARTBEAT_SECONDS` (default 30), pg-boss fails that attempt and another worker retries it.

Useful queries (read-only):

```sql
-- Backlog by queue and state
select name, state, count(*) from medusa_jobs.job group by 1, 2 order by 1, 2;
-- Dead-lettered events, newest first
select id, data->>'name' as event, created_on, output from medusa_jobs.job
where name = 'medusa-events-failed' order by created_on desc limit 20;
-- Workflows waiting on a retry or timeout
select data->>'workflowId', data->>'transactionId', data->>'type', start_after from medusa_jobs.job
where name = 'medusa-workflows' and state in ('created', 'retry') order by start_after;
```

## Tables (schema `medusa_infra`)

| Table | Holds | Cleared |
| --- | --- | --- |
| `workflow_checkpoint` | Live checkpoints of running workflows | when the workflow finishes, or at its TTL |
| `workflow_lease` | 2-second save leases | at expiry |
| `workflow_schedule` | Registered scheduled workflows | when Medusa removes the schedule |
| `event_group` | Events staged by a running workflow | on release or clear, or after 10 minutes |
| `event_delivery` | Subscribers that already handled an event | after 2 days |
| `notification_payload` | NOTIFY payloads over 7000 bytes | after 10 minutes |
| `cache_entry`, `caching_entry` | Cache entries | at their TTL |

Every process sweeps expired rows every 5 minutes, one at a time across processes (a transaction-level try-lock), in batches of 5,000. Medusa's own `workflow_execution` (history) and `locking` tables stay in `public`.

## Deploys

- Run `pnpm --filter medusa db:migrate` (direct URL) before the new release starts. `medusa_infra` and `medusa_jobs` migrate themselves on first use, under advisory locks.
- When a release adds a payment provider, start the first instance before the others. Medusa's payment module registers new providers at boot, and two processes registering the same new one at once fail with "Payment provider with id … already exists". A restart of the failed instance succeeds. The verification suite starts its processes one at a time for this reason.

## Recovery

| Symptom | Check | Fix |
| --- | --- | --- |
| Events pile up in `created` | Is a `worker` (or `shared`) process running? | Start one. Nothing is lost while none runs. |
| An event keeps failing | `medusa-events-failed`, its `output.failedSubscribers` | Fix the subscriber, then move the job back with pg-boss `redrive('medusa-events-failed')` (follow-up F4 in NOREDIS/DECISIONS.md adds a command). |
| A cart cannot complete: "Failed to acquire lock" | `select * from locking where id = '<cart id>'` | An expired row is reclaimed on the next attempt (decision N5). A row with no expiry needs `delete from locking where id = '<cart id>'`. |
| A workflow sits in `invoking` | `workflow_execution.state`, and its `medusa-workflows` job | Steps with a `timeout` compensate when it passes; steps with retries resume on any worker. |
