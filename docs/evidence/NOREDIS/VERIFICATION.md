# NOREDIS verification

The nine production checks for [ADR 0013](../../adr/0013-medusa-on-postgres-only.md). Every one is an integration test in `apps/medusa/integration-tests/infra/postgres-only.spec.ts`, run by `pnpm --filter medusa test:infra` and by the CI `medusa` job against a `postgres:18` service with no Redis service. The suite starts three real `medusa start` processes on one fresh database: servers A and B (`MEDUSA_WORKER_MODE=server`) and worker W (`worker`), and kills them with SIGKILL where a test says so.

Results below are from the CI run on the PR's final head and from the local gate run (Postgres 18 on port 54329, nothing listening on 6379). See the PR for the run links.

| # | Check | Test (`describe › it`) | Result |
| --- | --- | --- | --- |
| 1 | Concurrent checkout and inventory protection | `1. concurrent checkout and inventory protection › sells the last unit exactly once when six carts complete at once across two servers` | RESULT_1 |
| 2 | Payment and webhook idempotency | `2. payment and webhook idempotency › completes the cart once for a signed Stripe webhook and changes nothing when it is replayed` | RESULT_2 |
| 3 | Persistent event delivery | `3. persistent event delivery › delivers an event emitted while no worker runs, once one starts` and `› redelivers an event whose worker was killed while handling it` | RESULT_3 |
| 4 | A failed workflow recovers and compensates | `4. a failed workflow recovers and compensates › resumes a workflow after its processes were killed, through its persisted retry job` and `› compensates a workflow whose process was killed mid-step, leaving no half state` | RESULT_4 |
| 5 | Background job retries | `5. background job retries › retries a failing subscriber with backoff, then dead-letters the event`; scheduled jobs (M4's included) in `5b. scheduled jobs › …` | RESULT_5 |
| 6 | Multi-instance | `6. multi-instance … › runs one lock holder at a time across both servers`, `› finishes a workflow on the worker and tells the server that started it`, `› shares cache entries and their invalidation between the servers`; events emitted on A and B and handled on W in items 3 and 8 | RESULT_6 |
| 7 | Restart recovery | `7. restart recovery › frees an execute() lock the moment its holder dies`, `› lets another owner take an acquire() lock once its dead holder's expiry passes`, `› keeps cache entries across a restart`; plus the restarts inside items 3, 4, 5b and 9 | RESULT_7 |
| 8 | Connection pooling | `8. connection pooling › stays within the configured pools under load` (300 concurrent requests, `pg_stat_activity` sampled every 100 ms, bound `3 × (4 + 3 + 1)`) | RESULT_8 |
| 9 | Auth and session persistence | `9. auth and session persistence › keeps a staff token valid across a server restart and on the other server` | RESULT_9 |

## What each test proves, and what it does not

1. Six carts for the last unit complete at the same moment, three on A and three on B. Exactly one becomes an order; the inventory level ends at stocked 1, reserved 1. The lock is Medusa's official Postgres provider (`pg_advisory_xact_lock`) inside `reserveInventoryStep`.
2. A Stripe `payment_intent.amount_capturable_updated` event, signed with a signing secret generated for the run, completes the cart through Medusa's own route, subscriber and `processPaymentWorkflow`. Two replays of the same event leave the order, its payment and the payment session byte-for-byte unchanged. Stripe's API is never called: the payment session is the system provider's, so authorising it needs no network. NOT VERIFIED here: a webhook from a real Stripe account (owner action O2 in `docs/evidence/P3-0/DECISIONS.md`).
3. With W killed, an event emitted on A stays in `medusa_jobs.job` as `created` and is delivered once W starts. An event whose subscriber is mid-way when W is killed is delivered again after the heartbeat window, and runs to completion once.
4. Resume: a step that fails schedules its retry as a pg-boss job; A and W are both killed; nothing runs while they are down; after the restart the retry runs on W and the workflow ends `done`. Compensate: A is killed while running an async step with a 5-second timeout; the timeout job runs on W, compensates the first step (its row is deleted) and the execution ends `reverted` or `failed`. Medusa persists step timeouts only for async steps (`@medusajs/orchestration` `scheduleStepTimeout`), so a synchronous step whose process dies stays `invoking` until something else resumes it, with Redis or without.
5. A subscriber that always fails runs three times, at least a second apart, and its event ends `failed` with a copy in `medusa-events-failed`; no fourth run happens. `5b` shows `cancel-expired-authorizations` and `release-expired-delivery-holds` (M4) registered with a queued next run, and an interval job running once per slot on W across a W restart.
6. Two `execute()` holders of one key on A and B never overlap. A workflow started on A finishes on W, and A learns of it over LISTEN/NOTIFY. Cache entries set on one server are read, cleared and tag-cleared from the other.
7. A lock held in `execute()` frees as soon as its process dies (the transaction ends). An `acquire()` lock of a dead owner is taken by another owner once its expiry passes (decision N5); before the fix it was never taken. Cache entries survive a restart.
8. Under 300 concurrent requests across A and B, connections to the database never exceed the configured bound. It does not measure Neon's pooler; the runbook sizes that from Neon's published limits.
9. A staff token from `POST /auth/user/emailpass` on A still works on A after A is killed and restarted, and on B. Sessions are bearer JWTs over identities in Postgres (decision N7), not server-side session rows.
