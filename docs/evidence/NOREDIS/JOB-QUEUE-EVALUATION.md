# pg-boss or Graphile Worker for Medusa's jobs

2026-11-29. Both packages were read at the versions npm served that day, from their published tarballs (`npm pack pg-boss@12.40.0 graphile-worker@0.18.0`). Paths below are inside those tarballs.

## What the job layer has to do

Medusa's Redis modules use BullMQ for four things, and the Postgres modules need the same four (`@medusajs/event-bus-redis` `dist/services/event-bus-redis.js`, `@medusajs/workflow-engine-redis` `dist/utils/workflow-orchestrator-storage.js`):

1. Event delivery: one job per event, run once by one worker, with `attempts`, `backoff`, `delay`, `priority` and a `jobId` for deduplication.
2. Workflow retries and step and transaction timeouts: delayed jobs with string ids (`retry:<workflow>:<transaction>:<step>:<attempt>`), removable while still pending (`clearRetry`, `clearStepTimeout`).
3. Scheduled workflows (Medusa scheduled jobs), by cron expression or by an `interval` in milliseconds.
4. Surviving a dead worker: BullMQ moves a stalled job back to the queue.

The job layer must also run through Neon's pooled host, which is PgBouncer in transaction mode ([Neon connection pooling](https://neon.com/docs/connect/connection-pooling)), and must leave failed work somewhere it can be inspected (verification item 5).

## Comparison

| Need | pg-boss 12.40.0 | Graphile Worker 0.18.0 |
| --- | --- | --- |
| Retry with backoff | `retryLimit`, `retryDelay`, `retryBackoff`, `retryDelayMax` per queue or per job (`dist/types.d.ts`, `QueueOptions`, lines 629-684). | Fixed formula: `run_at = greatest(now(), run_at) + exp(least(attempts, 10)) seconds` (`sql/000001.sql` and later migrations). `maxAttempts` defaults to 25 (`sql/000001.sql:19`). The delay is not configurable per job. |
| Failed after the last attempt | A dead-letter queue per queue (`deadLetter`, `dist/types.d.ts:909`), and a handler can send one job straight to it (`JobResultStatus = 'deadletter'`, line 1179). `redrive()` moves dead-lettered jobs back. | The job stays in the jobs table with `attempts = max_attempts` and is never picked again. No separate dead-letter queue. |
| Dead worker | `heartbeatSeconds` per queue: a worker that stops heartbeating has its job failed and retried (`dist/types.d.ts:683`). | A job locked by a worker that died is picked again once its lock is 4 hours old (`locked_at < NOW() - interval '4 hours'`, `sql/000001.sql:102`). |
| Job ids and removal | `send(name, data, { id })` with a uuid id; a second send with the same id is ignored; `findJobs`, `deleteJob`, `cancel` by id (`dist/index.d.ts:33-77`). | `jobKey` (any string) with `jobKeyMode` `replace` / `preserve_run_at` / `unsafe_dedupe`, and `remove_job(job_key)` (`dist/interfaces.d.ts:66, 239-243, 475-483`). Closer to BullMQ's string ids. |
| Cron and intervals | `schedule(name, cron)`, minute or second precision. | A crontab, minute precision. Neither does Medusa's millisecond `interval` schedules. |
| Through PgBouncer transaction mode | Works by polling. LISTEN/NOTIFY is optional (`useListenNotify`, off by default), and its docs say it "will not work through PgBouncer in transaction pooling mode" (`dist/types.d.ts:594`). | Built around a LISTEN connection for new-job wakeups, reconnecting with backoff (`dist/main.js:23-24`); it also polls (`pollInterval`, `dist/interfaces.d.ts:584`). The LISTEN connection needs the direct host. |
| Sharing the app's pool | `db` option: any object with `executeSql(text, values)` (`dist/types.d.ts:18-60`, `DatabaseOptions.db` at line 101), so it can run on a pool this app sizes. | Takes a `pgPool` or a connection string; runs its own worker connections. |
| Module format | ESM only (`"type": "module"`). | ESM only (`"type": "module"`). |
| Node | `>=22.12.0` | `>=22.18.0` |
| Licence | MIT | MIT |
| Maintenance | 12.40.0 published 2026-11-25. | 0.18.0 published 2026-09-08. |

## Decision

pg-boss. Made with the `product-decisions` skill (decision N3 in [DECISIONS.md](DECISIONS.md)).

- Item 5 asks for retries with backoff and a dead-letter or failed state. pg-boss has both as settings; Graphile Worker has a fixed backoff and no dead-letter queue.
- Medusa lets each emit choose `attempts` and `backoff` (`EventBusRedisModuleOptions.jobOptions`), and pg-boss takes both per job. Graphile Worker could take the attempt count but not the delay.
- It works through Neon's pooled host with no second connection type. The one LISTEN connection this design needs is for workflow notifications, not for jobs, and polling at 0.5 s keeps event latency under a second without it.
- The `db` adapter puts its queries on the same bounded pool as the other infrastructure modules, which is what verification item 8 measures.

What Graphile Worker does better: string job keys match BullMQ's ids directly, where pg-boss needs a name-based uuid (`apps/medusa/src/infra/postgres/ids.ts`); and its LISTEN wakeups give lower latency. Neither outweighs the failure handling.

Reopen when: pg-boss stops shipping releases for six months, or Medusa's own job options move to something pg-boss cannot express.
