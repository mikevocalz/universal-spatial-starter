# M7 review

## Security review (`ecc:security-reviewer`, commit 51fd4d0)

No critical or high findings. Confirmed from the Medusa 2.23.1 source: `@medusajs/framework` `dist/http/router.js` applies admin authentication (bearer, session, api-key) to every route under `/admin`, so the reconcile routes need a signed-in admin or a secret API key. Store reads use knex bound parameters only; the migration script is fixed DDL; the admin panel renders findings as React text.

| # | Severity | Finding | Outcome |
| --- | --- | --- | --- |
| 1 | Medium | The lock spans processes only with a shared locking provider; before #73, `main` uses Medusa's in-memory one | Resolved by merging main after #73: the Locking Module's default provider is now `locking-postgres`, and this code uses only the Locking Module API |
| 2 | Medium | A 600 s lock could lapse on a large catalog | Raised to 1,800 s |
| 3 | Medium | If storing the failed report throws (table missing), nothing says why | The second failure is logged with the cause (`db:migrate` not run), then rethrown |
| 4 | Low | Stored error text could carry a URL password or an Authorization value from a non-Payload error | `redact()` in `run.ts` strips both before storing and logging |
| 5 | Low | Handles and variant id lists inside a finding were unbounded | Text capped at 200 characters, lists at 50 entries (`diff.ts`) |
| 6 | Low | Both catalogs and every finding are built in memory | Accepted for catalog sizes; noted in PERF.md |
| 7 | Low | Pruning also removes old `failed` rows | Intended: 90-day retention covers every state |

The reviewer also flagged the docs index row that said "a Node host and Redis for Medusa". #73 rewrote it, and this branch has it from `git merge origin/main`.

## Gates

Run locally on this branch after `git merge origin/main` (#63, #73), with `TURBO_FORCE=true`, Node 24.22.3, pnpm 12.22.0.

| Gate | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | PASS |
| Typecheck | `pnpm typecheck` | PASS, 19 of 19 tasks |
| Lint | `pnpm lint` | PASS, 19 of 19 tasks |
| Medusa build | `pnpm --filter medusa build` | PASS (exit 0). The first attempt failed before compiling because this machine's SWC binding cache sat under a shared-writable volume; rerun with `SWC_NATIVE_BINDING_CACHE` set to a user-owned directory |
| Tests | not run (owner instruction); see HANDOFF-TESTS.md | NOT VERIFIED |

## CI (PR #76, run 46335581070)

| Job | Result |
| --- | --- |
| ci, bundle-size, bundle-size-native (ios, android), swift-native-navigation | PASS |
| medusa: install, typecheck, lint | PASS |
| medusa: `pnpm --filter medusa test` | FAIL on both attempts, in `integration-tests/http/commerce.spec.ts` only: 3 of 137 tests on the first run (promotions, inventory, returns), 2 of 137 on the rerun (two inventory tests). Each failure is an unhandled `pg` error, "terminating connection due to administrator command" or "Connection terminated unexpectedly", while test databases are dropped under live pg-boss connections. A different set fails each run, and no test touches the reconcile. Not chased, per the owner instruction; listed in HANDOFF-TESTS.md |
| medusa: `test:infra`, build, boot | Skipped by CI after the test step failed. The build passed locally (above) |
