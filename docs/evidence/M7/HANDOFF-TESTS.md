# M7 test handoff

Owner instruction (2026-11-29): no test suites were written or run in this PR. Typecheck, lint and build were the only gates. Each test below is NOT VERIFIED and is handed to whoever runs the test pass. Run them against a real Medusa and a real Payload on throwaway databases (Prompt 3, section 8), never mocks of either.

Local setup used by every Medusa test: Postgres 18, then from `apps/medusa`:

```bash
DB_HOST=localhost DB_PORT=54329 DB_USERNAME=<user> DB_PASSWORD=<password> pnpm --filter medusa test
```

## Unit: the diff (`src/reconcile/diff.ts`)

Add `apps/medusa/src/__tests__/reconcile-diff.unit.spec.ts`; run `pnpm --filter medusa test` (unit specs run without `DB_HOST`).

| # | Scenario | Expected | Status |
| --- | --- | --- | --- |
| U1 | Same products and variants on both sides | No findings, counts equal the inputs | NOT VERIFIED |
| U2 | Medusa product with no Payload document | One `missing_in_payload` with its id and handle | NOT VERIFIED |
| U3 | Payload document whose `medusaId` Medusa lacks | One `orphaned_in_payload` with that `medusa_id` | NOT VERIFIED |
| U4 | Payload document with no `medusaId` | One `orphaned_in_payload` with `medusa_id: null` | NOT VERIFIED |
| U5 | Variant in Medusa missing from Payload's rows | `variant_mismatch.missing_variant_ids` lists it | NOT VERIFIED |
| U6 | Payload row for a variant Medusa deleted, and a row with no `medusaId` | `extra_variant_ids` lists the id and `null` | NOT VERIFIED |
| U7 | Variant title differs | `title_mismatches` has both titles | NOT VERIFIED |
| U8 | Medusa variant with a null title, Payload row titled with the variant id (what the sync writes) | No finding | NOT VERIFIED |
| U9 | Inputs shuffled | Same findings in the same order | NOT VERIFIED |

## Integration: job, storage and routes (real Postgres)

Add `apps/medusa/integration-tests/http/reconcile.spec.ts` on `medusaIntegrationTestRunner`, with Payload served by the existing harness in `integration-tests/payload/harness.ts`.

| # | Scenario | Expected | Status |
| --- | --- | --- | --- |
| I1 | `pnpm --filter medusa db:migrate` on an empty database | `payload_reconcile_report` exists with its index; a second migrate is a no-op (row in `script_migrations`) | NOT VERIFIED |
| I2 | Seeded catalog, full sync done, then `runReconcile` | One report, state `succeeded`, zero findings | NOT VERIFIED |
| I3 | Delete a Payload document directly, add one by hand, edit a variant title in Payload, then reconcile | State `drift`, one finding of each kind, ids correct | NOT VERIFIED |
| I4 | After I3, count Payload documents and Medusa products | Unchanged: the reconcile wrote nothing to either | NOT VERIFIED |
| I5 | Payload stopped during the run | State `failed`, `error` set, no exception out of the job | NOT VERIFIED |
| I6 | `PAYLOAD_SERVER_URL` unset | State `not_configured` | NOT VERIFIED |
| I7 | Two `runReconcile` calls at once | One report; the other returns `skipped` | NOT VERIFIED |
| I8 | More than 1,000 findings | 1,000 stored, `truncated` true, counts complete | NOT VERIFIED |
| I9 | A report row older than 90 days, then a run | The old row is gone, newer rows stay | NOT VERIFIED |
| I10 | `GET /admin/payload/reconcile` without an admin token | 401 | NOT VERIFIED |
| I11 | `GET /admin/payload/reconcile?limit=0`, `?limit=500`, `?limit=abc` | 1, 100 and 30 reports at most | NOT VERIFIED |
| I12 | `GET /admin/payload/reconcile/precon_bad` and an unknown well-formed id | 404 both | NOT VERIFIED |
| I13 | `POST`, `PUT` or `DELETE` on either route | No handler (404) | NOT VERIFIED |
| I14 | The scheduled job is registered: `medusa develop` logs `reconcile-payload` at boot in worker or shared mode | Registered with `17 3 * * *` | NOT VERIFIED |

## Manual

| # | Scenario | Expected | Status |
| --- | --- | --- | --- |
| M1 | `pnpm dev:stack` from a fresh clone after the README's one-time setup | :3000, :5174, :9000 and Metro :8081 all answer | NOT VERIFIED |
| M2 | `pnpm --filter medusa reconcile` | Prints the report id and state | NOT VERIFIED |
| M3 | Medusa Admin → Settings → Payload shows the Nightly check panel for each state | Labels and findings as in `reconcile-report.tsx` | NOT VERIFIED |
| M4 | The runbooks' commands (`curl $PAYLOAD_SERVER_URL/auth/ok`, `curl $BETTER_AUTH_JWKS_URL`, `pg_dump`, `pg_restore`) on a staging environment | Each does what the runbook says | NOT VERIFIED |
| M5 | Neon point-in-time restore of a staging branch, then a reconcile | Drift report matches the restored moment; a full sync clears it | NOT VERIFIED |

## Existing suite: CI failure seen on this PR

| # | Item | Status |
| --- | --- | --- |
| C1 | `integration-tests/http/commerce.spec.ts` failed twice in CI on PR #76 with unhandled `pg` connection-terminated errors (different tests each run: promotions, inventory, returns). Check whether it also flakes on `main` after #73, and whether the reconcile's migration script or job changes anything there. Command: `DB_HOST=... pnpm --filter medusa test -- integration-tests/http/commerce.spec.ts`, several times | NOT VERIFIED |

## Failure drills (Prompt 3, section 8)

| # | Drill | Status |
| --- | --- | --- |
| D1 | Payload down during sync, then the nightly report | NOT VERIFIED |
| D2 | Duplicate Stripe webhook (resend the same event) | NOT VERIFIED |
| D3 | Replayed product event | NOT VERIFIED |
| D4 | Expired Better Auth token against `/store/identity/me` | NOT VERIFIED |
