# W4a review

Three review subagents read the staged diff before the first push: `ecc:security-reviewer`, `ecc:database-reviewer` (with read-only SQL against the local `starter` database) and `ecc:typescript-reviewer` (which also ran `tsc`, `eslint` and the unit tests). Each finding was checked against the code before acting on it.

| # | Finding (reviewer) | Severity | Resolution |
| --- | --- | --- | --- |
| 1 | A customer could `PATCH /payload-api/users/:id` with a new `email`, skipping Better Auth's change-email confirmation (security, TypeScript) | high | `email` field update is admin-only. `integration.test.ts` "keeps email changes out of Payload REST" |
| 2 | Production started with no `BETTER_AUTH_URL` (fell back to localhost) or a plain-http one, which feeds passkey RP id, JWT issuer and origins (TypeScript) | high | `readAuthEnv` refuses production without an https `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET`; a malformed URL throws a named error. `handler.test.ts` |
| 3 | Preview branches defaulted to `main` as parent, copying production sessions and password hashes into a job that runs PR code; the parent-name guard could never fire (database) | high | `NEON_PREVIEW_PARENT` is required and must not be `main` or `production`; Dependabot skipped; job timeouts. ADR 0011 updated |
| 4 | Payload's CSRF list does not cover writes authenticated by the Better Auth cookie (security) | medium | Same-origin check on non-auth writes in `handler.ts` (`DECISIONS.md` A9). `handler.test.ts`, integration "refuses a cross-site write" |
| 5 | A customer's direct `PATCH /bags/:id` bypassed the merge lock and could lose lines (database) | medium | Bag update is admin-only (`DECISIONS.md` A10); integration test expects `403` |
| 6 | `GET /bags/mine` wrote a row and took a lock (security, TypeScript) | medium | Read-only now; `{ id: null, items: [] }` until the first merge. `CONTRACT.md` updated |
| 7 | No body-size limit before parsing the merge body; bad JSON and bad shape gave one message (security, TypeScript) | medium | `413` over 64 KiB, checked on `content-length` and on the text; distinct `400` for non-JSON. Integration test |
| 8 | `rate_limits.last_request` defaulted to a constant: the plugin evaluated `Date.now()` once at config time (database) | medium | `customizeCollection` removes the default; migration regenerated |
| 9 | No indexes on `verifications.identifier`, `accounts (provider_id, account_id)`, `passkeys.credential_i_d`, `sessions.expires_at` (database) | medium | Added through `customizeCollection` (`src/auth/collections.ts`); the accounts pair is unique |
| 10 | `migrate:down` of the initial migration fails: `migrateDown` deletes from `payload_migrations` and `payload_preferences` after `down()` drops them (database) | medium | Confirmed by running it on `starter`. Keeping those tables in `down()` broke the next `up()`, so the generator's `down()` stays, with a comment; a follow-up in `INVENTORY.md` |
| 11 | The fixed development Payload secret applied whenever `NODE_ENV` was not `production` (security, TypeScript) | medium | Fixed value only for `development` and `test`; otherwise a random secret per process |
| 12 | Public-prefix leak check named five variables only (TypeScript) | medium | Any public name containing `SECRET`, `PASSWORD`, `PRIVATE_KEY`, `DATABASE` or `POSTGRES` is refused too. `env.test.ts` |
| 13 | `mergeLines` dropped lines past 100 silently (TypeScript) | medium | Response carries `dropped`. `bags-merge.test.ts` |
| 14 | `killTransaction` ran for a caller-owned transaction, and a rollback error could replace the original (database, TypeScript) | low | Only the owner rolls back; a rollback failure is logged and the original error rethrown |
| 15 | A thrown error in `handlePayloadRequest` answered without the private cache headers (TypeScript) | low | Caught, logged, answered `500` with `Cache-Control: private, no-store` |
| 16 | The integration test drops the `payload` schema of whatever database the variable names (database) | low | Refuses anything but a local database whose name ends in `_test` |
| 17 | The role-escalation test accepted two outcomes (TypeScript) | low | Asserts the real one: `200`, account created as `customer` |
| 18 | The access matrix counted any of five query shapes as "own" for every collection (TypeScript) | low | Each collection's own-query is named exactly; a query on the wrong field fails |
| 19 | The DATABASE_URL boundary test missed `DB_URL`, `POSTGRES`, `NEON` names, destructuring reads and `...process.env` forwarding (TypeScript) | low | Patterns widened |
| 20 | Staged-upload tokens accepted any size at issue, and the HMAC input had no domain tag (TypeScript) | low | Size 1 byte to 25 MB on issue and read; HMAC input prefixed. `handler.test.ts` |
| 21 | JWKS test did not check for a `privateKey` field (security) | low | Added |
| 22 | Users delete would fail while the user owns rows with NOT NULL, SET NULL foreign keys (database) | low | Already handled by the `beforeDelete` hook; integration test "deletes a user who still has a session and a bag" added |

Not changed, with reasons:

- Sales reps read every user row (security #2): intended, `DECISIONS.md` A7.
- The native scheme in `trustedOrigins` (security #4): Better Auth's Expo integration needs it, and NYC-MON runs the same. W4b's native sign-in uses ID tokens or PKCE, not tokens in redirect URLs.
- The `role` claim can be 15 minutes stale after a demotion (security #6): written into `CONTRACT.md` for verifiers.
- Malformed bag rows dropped by `linesFromDoc` (TypeScript #6): rows are written only through validated fields; nothing else writes them.
- `lock.ts` reaches into the adapter's `sessions` map (TypeScript #11): read from `@payloadcms/drizzle` 4.0.0-beta.12 by the database reviewer (keyed by transaction id, pinned client); the integration test exercises it on every merge, so an adapter change fails CI.
- Action SHA pinning, pool timeouts, a separate migrate URL, rate limits on bag routes: follow-ups in `INVENTORY.md`.

CI and PR-bot review threads are answered on the PR.

## Devin Review on #59 (599a33a)

| Thread | Resolution |
| --- | --- |
| `load-config.ts:16`: the integration test kept a `DATABASE_URL` already in the environment, so the schema drop could hit a database the `_test` check never saw | Real. The test now sets `DATABASE_URL` to the checked URL outright. Re-run with `DATABASE_URL` pointing at the `starter` database: the suite passed and `starter`'s schema was untouched |
| `bunnyMedia.ts:193`: a REST `select` narrows `doc`, so the hooks could miss filenames and skip the Bunny upload or delete | Real. `afterChange` reads filenames from the incoming data as well as `doc`; a new `beforeDelete` reads the full document and `afterDelete` deletes from it |
| `options.ts:111`: passkey ceremonies on a storefront origin fail, since the verifier accepted only the API origin | Real when the storefront is its own origin. `origin` is now every Payload origin; the RP id note says a separate site needs a shared parent domain |
| `endpoints.ts:58`: a merge body without `Content-Length` was buffered whole, and counted in characters | Real. The body is read as a stream and cut off at 64 KiB of bytes |
