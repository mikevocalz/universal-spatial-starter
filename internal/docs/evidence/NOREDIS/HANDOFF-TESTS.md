# NOREDIS: tests handed off

2026-11-29. The owner stopped all testing for this lane until the end of the program, and handed the testing to another session. From then on this lane ran only typecheck, lint and build. All three pass on the final head, and so does `pnpm --filter medusa build`.

Every item below is **NOT VERIFIED on the final head**. Some of them passed earlier, on commit `2fdee84`, in CI run [46330828933](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46330828933): `test:infra` 17/17 and `test` 123/123. The local gates on that commit gave the same counts. Code changed after `2fdee84`:

- the Codex fixes in `fe91b8a`: grouped events are now released in one transaction, and LISTEN reconnects are serialised;
- the review fixes that came before them, recorded in [REVIEW.md](REVIEW.md).

Those earlier passes are evidence about `2fdee84` only. They prove nothing about the final head.

## Setup for every command

- Postgres 13 or newer, reachable through `DB_HOST`, `DB_PORT`, `DB_USERNAME` and `DB_PASSWORD`. The role must be able to create databases.
- No Redis anywhere. First check that nothing answers on port 6379 and that no `REDIS_*` variable is set.
- On this machine the gates script does all of the above (`/Volumes/QNX/work/atelier-noredis-gates.sh medusa`). It refuses to run if 6379 answers. Ports 9411, 9412 and 9413 must be free.

```sh
DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier pnpm --filter medusa test:infra   # the nine items below
DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier pnpm --filter medusa test         # unit + the HTTP suites
```

CI runs both in the `medusa` job. To see a spawned process's log, set `INFRA_LOG_DIR` to a directory and every `medusa start` process writes its output there. Set `INFRA_KEEP_DB=1` to keep the test database afterwards for inspection.

## The nine verification items

All are in `apps/medusa/integration-tests/infra/postgres-only.spec.ts`. To run one item alone, add `-t "<describe name>"` to the jest command in `apps/medusa/scripts/test.mjs`, or run it directly:

```sh
cd apps/medusa && TEST_TYPE=integration:infra DB_HOST=… node --experimental-vm-modules node_modules/jest/bin/jest --runInBand --forceExit integration-tests/infra/postgres-only.spec.ts -t "^1\. "
```

| # | Item | Test | Status |
| --- | --- | --- | --- |
| 1 | Six parallel checkouts on the last unit, across servers A and B, sell exactly one; the level ends at stocked 1, reserved 1 | `1. concurrent checkout and inventory protection › sells the last unit exactly once…` | NOT VERIFIED (passed on `2fdee84`) |
| 2 | A Stripe webhook signed with a locally generated `whsec_` completes the cart once; two replays change nothing | `2. payment and webhook idempotency › completes the cart once…` | NOT VERIFIED (passed on `2fdee84`) |
| 3 | An event emitted while no worker runs is delivered once W starts; an event whose worker is killed mid-subscriber is delivered again after the heartbeat window | `3. persistent event delivery › …` (two tests) | NOT VERIFIED (passed on `2fdee84`) |
| 4 | A workflow resumes through its persisted retry job after A and W are killed; an async step whose process dies times out on W and compensates, with no half state | `4. a failed workflow recovers and compensates › …` (two tests) | NOT VERIFIED (passed on `2fdee84`) |
| 5 | A failing subscriber runs 3 times with ≥1 s backoff, then its event is `failed` with a copy in `medusa-events-failed`; scheduled jobs, M4's included, are registered and an interval job runs once per slot across a W restart | `5. background job retries › …` and `5b. scheduled jobs › …` | NOT VERIFIED (passed on `2fdee84`) |
| 6 | Two `execute()` holders on A and B never overlap; a workflow started on A finishes on W and A hears it over LISTEN/NOTIFY; cache set, cleared and tag-cleared across A and B | `6. multi-instance … › …` (three tests) | NOT VERIFIED (passed on `2fdee84`) |
| 7 | An `execute()` lock frees when its holder is killed; an expired `acquire()` row of a dead owner is taken by another owner; cache survives a restart | `7. restart recovery › …` (three tests) | NOT VERIFIED (passed on `2fdee84`) |
| 8 | Under 300 concurrent requests on A and B, connections to the database stay ≤ `3 × (4 + 4 + 1)` | `8. connection pooling › stays within the configured pools under load` | NOT VERIFIED (passed on `2fdee84`) |
| 9 | A staff token from `POST /auth/user/emailpass` works on A after A is killed and restarted, and on B | `9. auth and session persistence › …` | NOT VERIFIED (passed on `2fdee84`) |

The existing HTTP suites (`checkout`, `commerce`, `stripe-webhook`, `identity`, `payload-sync`, `merchant-walkthrough`) also run on the Postgres modules in-process. They are NOT VERIFIED on the final head either. On `2fdee84` they passed 123/123.

## Tests that would have been written next

None of these exist yet. Each is NOT VERIFIED.

| Area | Scenario | Where | How to run |
| --- | --- | --- | --- |
| Grouped events (Codex P1 fix, `fe91b8a`) | A grouped release whose pg-boss insert fails rolls back: the `medusa_infra.event_group` rows are still there and a second release publishes them once | `apps/medusa/integration-tests/infra/postgres-only.spec.ts`, new `describe("3b. grouped events")`. To force the failure, revoke `insert` on `medusa_jobs.job` for one transaction from a test role, or drop the queue partition | `pnpm --filter medusa test:infra -t "3b"` |
| Grouped events | Two concurrent `releaseGroupedEvents` calls for one group publish each event exactly once | same file | same |
| LISTEN reconnect (Codex P2 fix) | Terminate the LISTEN backend (`select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'medusa-infra-listen'`), send a workflow NOTIFY during the backoff, and check that exactly one `medusa-infra-listen` session exists afterwards and that the waiting server is notified once | infra suite, item 6 | `pnpm --filter medusa test:infra -t "^6\. "` |
| Workflow lease owner (review D1) | A save that overruns its 2-second lease does not delete the next holder's lease | unit test against `PostgresDistributedTransactionStorage` with a real pool | `pnpm --filter medusa test` with `DB_HOST` |
| Schedules (review D3, D4) | A job with `numberOfExecutions: 2` runs twice in total across three worker restarts, and its next slot is never queued again | infra suite, `5b` | `pnpm --filter medusa test:infra -t "5b"` |
| Locking `execute` (review D6) | Under contention, a waiter past its `timeout` gets "Timed-out acquiring lock." and its pooled connection is back in the pool at once (`pg_stat_activity` shows no `pg_advisory_xact_lock` wait left behind) | infra suite, item 7 | `pnpm --filter medusa test:infra -t "^7\. "` |
| Session guard | `POST /auth/session` answers 400/`not_allowed` on a process started with `NODE_ENV=production` | infra suite: start a fourth process in production mode (it needs every production variable; see `apps/medusa/src/env.ts`) | `pnpm --filter medusa test:infra` |
| Sweeper | Expired rows in each `medusa_infra` table are deleted within one sweep, and two processes sweeping at once do not both run (the try-lock) | infra suite, with `SWEEP_MS` made configurable for the test | `pnpm --filter medusa test:infra` |
| Throughput | 1,200 events from `seedCatalog` drain within 60 s on one worker | the `payload-sync` HTTP spec already waits for the queue to drain (`eventQueueDrained`); add a timing assertion | `pnpm --filter medusa test` with `DB_HOST` |

## Needs an environment this lane does not have

| Item | Why it is not in CI | How to verify |
| --- | --- | --- |
| A Stripe webhook from a real Stripe test account | Needs the owner's Stripe keys (P3-0 owner actions O1 and O2) | Deploy, register `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe`, send a test event from the Stripe dashboard, then send it again; the order and payment must not change |
| Neon pooler and direct host | Needs a Neon project | Set `DATABASE_URL` to the `-pooler` host and `DATABASE_URL_UNPOOLED` to the direct host. Boot one server and one worker, then run item 6's workflow-notification scenario and item 8's load against them. Use Neon's monitoring page to confirm pooled and direct connection counts against [the runbook](../../../../docs/runbooks/medusa-postgres.md) |
| Neon scale-to-zero | Needs a Neon project | Let the compute suspend with no worker running, then emit an event; it must be delivered once a worker starts. With a worker running, expect the compute to stay awake (0.5 s polling) |
| Split server and worker on a real host | Needs a host | Deploy one `MEDUSA_WORKER_MODE=worker` and two `server` instances from one build. Start one instance first when a release adds a payment provider (NOREDIS follow-up F6) |
| Device work | Owner rule: devices last | None of this lane touches a client app |
