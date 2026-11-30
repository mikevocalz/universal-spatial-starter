# NOREDIS review findings

Two reviews ran on the diff before the PR was marked ready: `ecc:security-reviewer` and `ecc:database-reviewer`, both read-only, on 2026-11-29. Every finding is listed with what was done. Fixes are in the commit "fix(medusa): security and database review findings".

## Security review

| # | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| S1 | Medium | A malformed NOTIFY payload, a non-uuid payload id or a failed lookup rejected unhandled in `pubsub.ts` and could end the process. | Fixed: the dispatch is caught and logged, envelopes are validated (`c` a string, `m` a string or `r` a uuid), payloads over 8000 bytes are dropped. |
| S2 | Medium | Staff bearer JWTs live in `localStorage`, cannot be revoked, and used Medusa's 1-day default lifetime. | Fixed in part: `jwtExpiresIn` is 8 hours (`MEDUSA_JWT_EXPIRES_IN`). Revocation stays follow-up F2. A CSP for the admin host belongs to the hosting work, noted there. |
| S3 | Medium | Event payloads, which can include reset and invite tokens, stay in pg-boss tables: 24 hours completed, 30 days dead-lettered. | Fixed in part: completed events are deleted after 1 hour, dead-lettered ones after 7 days. Redacting fields per event would change what Medusa's own subscribers receive, so it is not done; database backups are as sensitive as the database. |
| S4 | Low | The probe's "local database" check read only the URL hostname, so `?host=remote` passed; probe inputs were unbounded. | Fixed: a URL with `host` or `hostaddr` parameters is never local (this also tightens strict mode), `readMedusaEnv` refuses `MEDUSA_INFRA_PROBE=true` in strict mode, and the probe routes clamp `holdMs`, `expire`, `timeout` and `ttl`. A tunnel to a remote database that shows as `localhost` still counts as local; that is the same rule ADR 0012 uses for secrets. |
| S5 | Low | The cookie-session guard keys on `NODE_ENV` and the database URL. | Accepted: it is the strict-mode rule every other guard in `src/env.ts` uses, and the failure mode is a session that does not survive a restart, not an auth bypass. |
| S6 | Low | Sweeping ran only in worker processes; `groupedEventsTTL` was unclamped. | Fixed: every process starts the sweeper (one runs at a time), and the TTL is clamped to 1 s to 7 days. |
| S7 | Low | A debug log printed whole workflow job data. | Fixed: it logs the job type and workflow id only. |
| — | Note | The CI workflow has no top-level `permissions: contents: read`. | Not changed here: the workflow-wide setting affects every job, and this PR only touches the `medusa` job. Recorded as follow-up F5. |

## Database review

| # | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| D1 | High | The 2-second save lease had no owner, so a holder that overran it could delete the next holder's lease. | Fixed: `workflow_lease.owner`; release deletes only its own row. |
| D2 | High | Twelve job handlers per process shared a pool of five, so lease and checkpoint queries could queue behind pg-boss. Polling keeps Neon awake. | Fixed: two handlers per queue (six in all) and an infrastructure pool of 8 by default; the runbook budgets the polling. |
| D3 | Medium | Each worker boot reset a schedule's remaining-run count. | Fixed: the count resets only when the schedule's options change. |
| D4 | Medium | Exhaustion was computed from the count before the decrement. | Fixed: read from `UPDATE … RETURNING`; an exhausted schedule is not re-queued on boot. |
| D5 | Medium | A keyed send could drop a job when maintenance deleted the finished row between `send` and `findJobs`. | Fixed: up to three attempts. |
| D6 | Medium | The official `execute` gives up in JavaScript but leaves the blocked `pg_advisory_xact_lock` holding a pooled connection; keys in different orders could deadlock. | Fixed in the subclass: `SET LOCAL lock_timeout` and sorted keys. The 32-bit key hash is the official provider's and is kept, so locks stay compatible with it. |
| D7 | Medium | Sweeps were uncoordinated and unbounded; `event_delivery` kept 15 days. | Fixed: a transaction-level try-lock, batches of 5,000, 2-day retention. |
| D8 | Low | `cache_entry` `LIKE` invalidation cannot use the primary key under a non-C collation. | Accepted: the table is TTL-bounded and Medusa core never calls the wildcard form. |
| D9 | Low | jsonb rejects NUL in event and cache payloads. | Fixed: `event_group.event`, `cache_entry.value` and `caching_entry.data` are text. |
| D10 | Low | Insert-and-delete churn on the lease, checkpoint and cache tables. | Fixed: `autovacuum_vacuum_scale_factor = 0.02` on those tables. |
