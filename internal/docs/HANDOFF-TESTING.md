# ATELIER testing and device handoff

The owner deferred every test suite and every device run in the ATELIER program to one final pass, done by a separate session (2026-11-29). This page is that session's starting point. It collects every deferred test and device check from `docs/evidence/*/`, the known failures, the stack setup, the owner actions that block testing, and the follow-ups a tester will run into.

It was written against `main` at `2502aeb` (W7, #78). Nothing on this page was run to write it except reading CI logs that already existed. Every status is copied from the evidence file named in the row, except the CI snapshot in [section 2.8](#28-what-ci-already-shows-on-main), which comes from the job logs of run [46352935256](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46352935256).

[Docs index](../../docs/README.md) · [Testing](../../docs/TESTING.md) · [Testing strategy](../../docs/release/TESTING-STRATEGY.md) · [Test mode](../../docs/release/TEST-MODE.md) · [Operations](../../docs/OPERATIONS.md)

## How to read this page

- **Status words.** `NOT VERIFIED` means the evidence file records no run on the merged code. `PASSED-on-<sha>` means the evidence file records a passing run on that commit only; it says nothing about later commits. `FAIL` means a run on `main` failed, with the run named.
- **Order of work.** Fix and confirm the P0 items in section 2 first, then the suites in section 3, then the device pass in section 4. The owner's rule is devices last: build and test everything first, then run simulators, emulators, phones and headsets in one final pass.
- **Recording results.** When an item passes, change its status in its own evidence file (for example `docs/evidence/M5/HANDOFF-TESTS.md`) to `PASSED-on-<sha>` with the command and a log path, and keep simulator results apart from physical-device results (master prompt section 8). Device claims need the device, OS version, build and permission state ([docs/README.md](../../docs/README.md#reading-rules)).
- **Secrets.** Never print, paste or commit a key. Every value on this page is a placeholder.

## Contents

1. [Bring up the stack locally](#1-bring-up-the-stack-locally)
2. [P0: known failures](#2-p0-known-failures)
3. [Deferred tests by workstream](#3-deferred-tests-by-workstream)
4. [The device pass](#4-the-device-pass)
5. [Owner actions that block testing](#5-owner-actions-that-block-testing)
6. [Open follow-ups a tester will run into](#6-open-follow-ups-a-tester-will-run-into)

## 1. Bring up the stack locally

### 1.1 Tools

| Tool | Version | Note |
| --- | --- | --- |
| Node | `.nvmrc` (24.22.3) | `nvm use` |
| pnpm | 12.22 through corepack | `corepack enable` |
| Postgres | 18 | Payload and Medusa each get their own database. Test databases must end in `_test`; the suites drop schemas and databases |
| Redis | none | Medusa runs on Postgres only (ADR 0013). Before any Medusa test, check that nothing answers on port 6379 and that no `REDIS_*` variable is set |
| Xcode, Android SDK | as `apps/mobile` needs | Only for the native builds and the device pass |

On this machine the earlier lanes used Postgres 18 on `localhost:54329`, user `atelier`, no password, and `source /Volumes/QNX/work/atelier-w3-env.sh` for Node and pnpm. The per-lane gate scripts are `/Volumes/QNX/work/atelier-<lane>-gates.sh` (for example `atelier-m5-gates.sh`, `atelier-w7-gates.sh`), and `/Volumes/QNX/work/atelier-noredis-gates.sh medusa` refuses to run when 6379 answers. Read a script before running it.

### 1.2 One-time setup

From [README.md](../../README.md#run-the-whole-stack-locally):

```bash
git clone https://github.com/mikevocalz/universal-spatial-starter.git
cd universal-spatial-starter
nvm use && corepack enable
pnpm install --frozen-lockfile
pnpm doctor

docker run -d --name atelier-pg -p 5432:5432 \
  -e POSTGRES_USER=<user> -e POSTGRES_PASSWORD=<password> -e POSTGRES_DB=starter postgres:18
docker exec atelier-pg createdb -U <user> medusa

pnpm env:init                                    # writes .env.local, pointing at the starter database
cp apps/medusa/.env.example apps/medusa/.env     # point DATABASE_URL at the medusa database
pnpm db:migrate && pnpm --filter medusa db:migrate
pnpm --filter medusa seed && pnpm --filter medusa seed:catalog
pnpm --filter @acme/payload seed:content
```

For Medusa's products to appear in Payload, create a Payload service account (Payload admin, Settings, Service accounts, Enable API key), put its key in `apps/medusa/.env` as `PAYLOAD_API_KEY` with `PAYLOAD_SERVER_URL=http://localhost:3000/payload-api`, and run `pnpm seed --target payload` once ([BACKEND.md](../../docs/BACKEND.md)).

### 1.3 Every day

```bash
pnpm dev:stack
```

`dev:stack` (M7, #76) is `turbo run dev --filter=web --filter=admin-vite --filter=medusa --filter=mobile`:

| Process | URL |
| --- | --- |
| Storefront (`apps/web`) and the Payload API | http://localhost:3000, API at `/payload-api` |
| Payload admin (`apps/admin-vite`) | http://localhost:5174/admin |
| Medusa and Medusa Admin (`apps/medusa`) | http://localhost:9000, admin at `/app` |
| Expo dev server (`apps/mobile`) | Metro on :8081 |

Native apps are development builds, not Expo Go. Build one once with `pnpm ios`, `pnpm android` or `pnpm android:quest`, then `pnpm dev:stack` or `pnpm dev:mobile` serves it. An Android emulator reaches the host through `10.0.2.2`, not `localhost`; either point the `EXPO_PUBLIC_*_URL` variables at it or run `adb reverse tcp:9000 tcp:9000` and `adb reverse tcp:3000 tcp:3000`. Which of the two the app expects is NOT VERIFIED (M7 device row).

`pnpm dev:stack` from a fresh clone is itself M7 manual test M1, NOT VERIFIED.

### 1.4 Environment variables

Names only. Values are placeholders such as `<sk_test_...>`; take real ones from the owner (section 5), never from a chat or a doc. Root variables live in `.env.local` (from `.env.example`); Medusa's in `apps/medusa/.env` (from `apps/medusa/.env.example`). Staging and production templates are `.env.staging.example` and `.env.production.example`; [ENVIRONMENT.md](../../docs/ENVIRONMENT.md) explains each.

**Needed for the local stack**

| File | Variables |
| --- | --- |
| `.env.local` | `DATABASE_URL=postgresql://<user>:<password>@localhost:5432/starter`, `PAYLOAD_SECRET=<random>`, `BETTER_AUTH_SECRET=<random>`, `BETTER_AUTH_URL=http://localhost:3000`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` (the `pk_...` the Medusa seed prints), `NEXT_PUBLIC_MEDUSA_REGION_ID`, and the same three as `EXPO_PUBLIC_MEDUSA_*` for the app; `MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`, `MEDUSA_REGION_ID` for Payload's server |
| `apps/medusa/.env` | `DATABASE_URL=postgresql://<user>:<password>@localhost:5432/medusa`; leave `DATABASE_URL_UNPOOLED` empty locally. `JWT_SECRET` and `COOKIE_SECRET` fall back to Medusa's defaults in development. `BETTER_AUTH_JWKS_URL`, `BETTER_AUTH_ISSUER`, `BETTER_AUTH_AUDIENCE` default to `apps/web` on :3000 |

**Needed per feature under test**

| Feature | Variables | Where |
| --- | --- | --- |
| Product sync Medusa to Payload (M1, M3, M7) | `PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY`, `PAYLOAD_USER_COLLECTION`, `PAYLOAD_ADMIN_URL` | `apps/medusa/.env` |
| Stripe payments (M0, M4, M5) | `STRIPE_API_KEY=<sk_test_...>`, `STRIPE_WEBHOOK_SECRET=<whsec_...>`; leave `STRIPE_LIVE_MODE` unset | `apps/medusa/.env` |
| Stripe customers (#63) | `STRIPE_SECRET_KEY=<sk_test_...>`, `STRIPE_WEBHOOKS_SIGNING_SECRET=<whsec_...>`; leave `STRIPE_ALLOW_LIVE_MODE` unset | `.env.local` |
| Stripe on the clients (M5) | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=<pk_test_...>`, `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=<pk_test_...>`, `STRIPE_APPLE_MERCHANT_ID` | `.env.local` |
| Storefront revalidation (M5 S3) | `STOREFRONT_REVALIDATE_URL`, `REVALIDATE_SECRET` on Medusa, Payload and web; at least 32 characters and https in production | both files |
| Quotes (W8) | `MEDUSA_ADMIN_API_KEY=<sk_...>`, `MEDUSA_QUOTE_REGION_ID`, `MEDUSA_QUOTE_SALES_CHANNEL_ID` | `.env.local` |
| Video consultations (W8) | `FISHJAM_ID`, `FISHJAM_MANAGEMENT_TOKEN` | `.env.local` |
| Push (W8) | `EXPO_ACCESS_TOKEN`, plus an EAS project id (`extra.eas.projectId` in `apps/mobile/app.config.ts` or `EXPO_PUBLIC_EAS_PROJECT_ID`) | `.env.local` |
| Studio+ (W9, #64, #70) | `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`, `NEXT_PUBLIC_REVENUECAT_WEB_API_KEY`, `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_HEADER`, `REVENUECAT_ALLOW_SANDBOX`, `REVENUECAT_PROJECT_ID` | `.env.local` |
| Models and media (W5, W7) | `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL` | `.env.local` |
| Sign-in providers (W4) | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_PASSKEY_RP_ID`, `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | `.env.local` |
| Headsets | `EXPO_PUBLIC_META_QUEST_APP_ID`, `PICO_APP_ID` | `.env.local` |
| Neon (staging, Prompt 3 section 8) | `DATABASE_URL` on the `-pooler` host and `DATABASE_URL_UNPOOLED` on the direct host, for Medusa; `NEON_PREVIEW_PARENT` for the preview workflow (not `main` or `production`) | Medusa deployment, CI |

**Test-only variables**

| Variable | Used by |
| --- | --- |
| `ATELIER_TEST_DATABASE_URL=postgresql://<user>@localhost:<port>/<name>_test` | `@acme/payload` integration tests; skipped when unset |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` | `pnpm --filter medusa test` and `test:infra`; without `DB_HOST` only unit specs run |
| `PAYLOAD_SYNC_TEST_DATABASE=<name>_test` | Medusa specs that start a real Payload (`integration-tests/payload/harness.ts`) |
| `INFRA_LOG_DIR`, `INFRA_KEEP_DB=1` | `test:infra`: per-process logs, keep the database afterwards |
| `ATELIER_MEDUSA_TEST_URL`, `ATELIER_MEDUSA_TEST_ADMIN_EMAIL`, `ATELIER_MEDUSA_TEST_ADMIN_PASSWORD` | `packages/commerce/src/__tests__/medusa.live.test.ts` |
| `SWC_NATIVE_BINDING_CACHE=<user-owned dir>` | `pnpm --filter medusa build` on this machine (M7 REVIEW: the shared volume broke the SWC cache) |

## 2. P0: known failures

Fix these before anything else. Items 2.1 to 2.5 are the ones the program already knew about. Items 2.6 and 2.7 were found while writing this page, in the CI logs of `main`. Section 2.8 is the CI snapshot they come from.

### 2.1 C1: `pnpm --filter medusa test` fails intermittently with pg errors

| | |
| --- | --- |
| Source | `docs/evidence/M7/HANDOFF-TESTS.md` C1, `docs/evidence/M7/REVIEW.md` (CI on #76) |
| Symptom | Unhandled `pg` errors, "terminating connection due to administrator command" or "Connection terminated unexpectedly", in `integration-tests/http/commerce.spec.ts`. A different set of tests fails each run: on #76, 3 of 137 on the first attempt (promotions, inventory, returns), 2 of 137 on the rerun (two inventory tests). It passed on #77, and `commerce.spec.ts` also passed in the last four `main` runs (section 2.8). Intermittent |
| Status | NOT VERIFIED |
| Suspected cause | `@medusajs/test-utils` creates and drops a database per test file. Since #73 the event bus, workflow engine, locking and caches run on Postgres (`apps/medusa/src/infra/postgres/`: `pg-boss.ts`, `runtime.ts`, `listener.ts`). The test database is dropped while pg-boss and the infrastructure pool still hold connections, Postgres terminates them, and one client without an `error` listener (or a shutdown that is not awaited before the drop) surfaces as an unhandled error. The `[pg-infra] idle connection error` warnings in the logs are the handled case; the failures are the unhandled one. Suspected, not proven |
| Reproduce | Run the file several times; one failure is enough. `for i in 1 2 3 4 5; do (cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier TEST_TYPE=integration:http node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --forceExit integration-tests/http/commerce.spec.ts) 2>&1 \| tail -5; done` |
| Done when | `pnpm --filter medusa test` passes five runs in a row locally and on CI, with no unhandled `pg` error in the output. Then remove its `continue-on-error` (2.5) |

### 2.2 Guest checkouts through `@acme/commerce` read back as `pending_payment`

| | |
| --- | --- |
| Source | `.github/workflows/ci.yml` (boot probe comment), M5 REVIEW S3, M5 DECISIONS F13 |
| Symptom | `packages/commerce/src/__tests__/medusa.live.test.ts` fails 2 of 3 in the boot probe on every `main` run since #75: "prices a cart on the server, refuses more than the stock, and completes it into a paid order" (`actual: 'pending_payment', expected: 'paid'`, line 162) and "completes a white-glove order only with a held delivery slot" (line 205). CI prints a warning and carries on |
| Status | FAIL on `2502aeb` (run 46352935256, warn-only) |
| Cause | M5 (#75) guards `GET /store/orders/:id` with `authenticate("customer", ["bearer"])` and `requireOrderOwner("params")` (`apps/medusa/src/api/middlewares.ts`, `apps/medusa/src/api/return-guard.ts`). #63's `completeCheckout` (`packages/commerce/src/medusa.ts`, around line 339) completes the cart, then re-reads the order through `store.order.retrieve` without a customer token to get the computed `payment_status`. The guarded route refuses a guest, the adapter falls back to the order from the complete call, which has no `payment_status`, and `orderState()` maps that to `pending_payment`. Every guest checkout through #63's provider reports the wrong result. The same guard will refuse `getOrderStatus` for a guest |
| Tied to | M5 follow-up F13: fold `@acme/commerce/storefront` into #63's `CommerceProvider` (one Medusa adapter, one `CommerceError`, #63's `StripePayment`). A fix needs a guest-safe status read: for example M5's `/store/identity/orders/:id/status` route, or reading `payment_status` from the cart-complete answer, decided as part of F13 |
| Reproduce | `pnpm dev:stack` (or `pnpm --filter medusa dev` after `db:migrate` and `seed`), create an admin with `pnpm --filter medusa exec medusa user -e <email> -p <password>`, then `ATELIER_MEDUSA_TEST_URL=http://localhost:9000 ATELIER_MEDUSA_TEST_ADMIN_EMAIL=<email> ATELIER_MEDUSA_TEST_ADMIN_PASSWORD=<password> node --test packages/commerce/src/__tests__/medusa.live.test.ts` |
| Done when | 3 of 3 pass, and the boot probe's `\|\| echo "::warning::..."` is removed so the test fails the job again (2.5) |

### 2.3 The nine Redis-free production checks on the merged code

| | |
| --- | --- |
| Source | [ADR 0013, Verification](../../docs/adr/0013-medusa-on-postgres-only.md#verification) |
| Status in the sources | NOT VERIFIED on the final head. PASSED-on-`2fdee84` (CI run 46330828933: `test:infra` 17/17, `test` 123/123). `fe91b8a` (grouped events in one transaction, serialised LISTEN reconnects) and the review fixes came after |
| What CI shows since | The `test:infra` step reported `Tests: 17 passed, 17 total` on `2502aeb` (run 46352935256), `8099258` (run 46350770161) and `500b70b` (run 46348991986). The step is `continue-on-error`, so its green tick alone proves nothing; the counts come from the job logs |
| Still to do | (a) Run `test:infra` locally on the head you test, with nothing on 6379: `DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier pnpm --filter medusa test:infra`. (b) Write the tests NOREDIS listed as next (section 3, NOREDIS N-rows); none exists, so the `fe91b8a` fixes have no test. (c) Item 8's bound reads `3 × (4 + 4 + 1)` in HANDOFF-TESTS.md and `3 × (4 + 3 + 1)` in VERIFICATION.md; read the assertion in `postgres-only.spec.ts` and correct the doc that is wrong. (d) Change each row in VERIFICATION.md to `PASSED-on-<sha>` |

### 2.4 M5's Payload migration snapshot predates main's tables

| | |
| --- | --- |
| Source | `docs/evidence/M5/HANDOFF-TESTS.md` M1 |
| Problem | `packages/payload/src/migrations/20261130_020000_m5_wishlists_drop_bags.json` was generated before #63's `20261129_230636_commerce_stripe`, #64's `20261129_231639_entitlements_sync` and `20261130_013435_webhook_events_transfer_server_event`, though its timestamp sorts after them. W7's `20261130_023148_w7_room_layout_showroom` and W8's `20261130_023531_inbox_and_consultations` were generated later on top of it. `payload migrate:create` diffs against the newest snapshot, so a stale one can make the next `migrate:create` propose tables that already exist |
| Status | NOT VERIFIED |
| Check | On an empty `_test` database: `DATABASE_URL=postgresql://<user>@localhost:54329/atelier_snapshot_test pnpm --filter @acme/payload migrate`, then `DATABASE_URL=… pnpm --filter @acme/payload migrate:status` (every migration applied), then `DATABASE_URL=… pnpm --filter @acme/payload migrate:create snapshot_check`. Expected: "No schema changes detected". If it writes a migration instead, read what it proposes; do not commit it as is. Delete any files it created, then fix the snapshot chain |
| Also | Re-run M5 T3 (the migration up, down and up again) after this. Note that W7's evidence names its migration `20261130_021456_w7_room_layout_showroom`; the file on main is `20261130_023148_w7_room_layout_showroom` |

### 2.5 Remove the non-blocking flags once the suites are green

Four places in `.github/workflows/ci.yml` let a failing test pass the job (owner, 2026-11-29; #77, #82, #83):

| Job, step | Flag | Remove when |
| --- | --- | --- |
| `ci`: `pnpm --filter web --filter './packages/**' test` | `continue-on-error: true` | 2.7 is fixed and the step passes, `@acme/payload` and `web` included |
| `medusa`: `pnpm --filter medusa test` | `continue-on-error: true` (comment cites C1) | 2.1 and 2.6 are fixed |
| `medusa`: `pnpm --filter medusa test:infra` | `continue-on-error: true` | 2.3 (a) passes |
| `medusa`: boot probe, `node --test ../../packages/commerce/src/__tests__/medusa.live.test.ts` | `\|\| echo "::warning::@acme/commerce live adapter test failed ..."` | 2.2 is fixed |

Then confirm a deliberate failure turns the job red (break one assertion on a scratch branch, push, see the job fail, revert). Also NOREDIS F5: add `permissions: contents: read` at the top of `ci.yml`.

### 2.6 The Medusa specs that start Payload failed on main (fixed in #85)

| | |
| --- | --- |
| Symptom | `pnpm --filter medusa test` on `2502aeb`: `Tests: 18 failed, 131 passed, 149 total`; `storefront.spec.ts`, `payload-sync.spec.ts` and `merchant-walkthrough.spec.ts` fail in every test. Each failure is `Payload exited during start` from `integration-tests/payload/harness.ts:93`, caused by `SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript parameter property is not supported in strip-only mode` at `packages/payload/src/inbox/notify.ts:69` (`constructor(private readonly payload: Payload) {}`) |
| Status | FAIL on `8099258` (W8, #80, run 46350770161) and `2502aeb` (run 46352935256). The same step passed 149/149 on `500b70b` (M6, #81, run 46348991986) and `88f8e99` (#83, run 46347901799) |
| Cause | W8 added a class with a parameter property. Node runs `.ts` files with type stripping only, which cannot erase parameter properties. Typecheck and the web build pass because they go through `tsc` and the bundler |
| Fix | FIXED in #85: `InboxListener` (`packages/payload/src/inbox/notify.ts`), `MedusaAdminError` (`packages/payload/src/inbox/medusa-admin.ts`) and `InboxError` (`packages/app/inbox/api.ts`) now declare the field and assign it in the constructor. Every `.ts` file under `packages/` and `apps/web` passes `module.stripTypeScriptTypes`. On #85's head `2d8b96d`, `medusa test` is 148 passed, 1 failed (the guest order read, 2.2) and `test:infra` 17/17 |
| Also suspected | `@acme/payload`'s own tests (`node --test`) load the same config, so T3, T4 and every Payload integration test probably fail the same way. NOT VERIFIED: they have not run in CI since #80 (2.7) |
| Reproduce | `cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier PAYLOAD_SYNC_TEST_DATABASE=atelier_m5_sync_test TEST_TYPE=integration:http node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --forceExit integration-tests/http/payload-sync.spec.ts` |

### 2.7 `@acme/app` registry tests fail, and CI then skips `@acme/payload` and `web` (found in CI logs)

| | |
| --- | --- |
| Symptom | `packages/app` fails 4 tests on `2502aeb` (3 on `88f8e99` and `500b70b`): "live routes: the starter labs, …" (`navigation/registry.test.ts:27`, the expected list lacks `/wishlist`, `/orders`, `/track`, `/returns`, `/consultations`, `/spaces/[id]`, `/spaces/measure`, `/showroom/[slug]`, `/inbox/[id]`, `/products/[slug]/configure`, `/products/[slug]/ar`, `/checkout`, `/checkout/confirm-order`, `/consultations/[id]/call`), "labs is on in development and off in production", "drawer sections keep registry order and drop groups with no live item", and "the registry feeds every surface: tabs, rail, actions and drawer" |
| Consequence | `pnpm --filter … test` stops at the first failing package (`ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`). In the `2502aeb` log, `@acme/payload` and `web` print nothing: their tests did not run. `@acme/app`'s `test:native` (jest-expo) runs only after its Node tests pass (`&&`), so it has not run either |
| Status | FAIL on `2502aeb`, `8099258`, `500b70b`, `88f8e99` |
| Cause | M5, W7 and W8 made routes live in `packages/app/navigation/registry.ts` without updating the expectations in `registry.test.ts` (M5 updated `shell-model.test.ts` only). Decide per route whether the expectation or the registry is wrong; do not just paste the actual list |
| Reproduce | `pnpm --filter @acme/app test`; to see every package's result at once, `pnpm --no-bail --filter web --filter './packages/**' test` |

### 2.8 What CI already shows on main

Read from the job logs (`gh run view <id> --log`); the step ticks are green because of the flags in 2.5.

| Run, commit | `ci` package tests | `medusa test` | `test:infra` | Live adapter test |
| --- | --- | --- | --- | --- |
| 46352935256, `2502aeb` (W7) | `@acme/app` 4 fail; analytics 72, assets 5, auth 30, billing 22, camera 22, commerce 47, entitlements 52, experimentation 6, observability 38, theme 529 (1 skipped), ui 303 pass; payload and web not run | 18 failed, 131 passed (2.6) | 17/17 | 1 pass, 2 fail (2.2) |
| 46350770161, `8099258` (W8) | `@acme/app` 4 fail; payload and web not run | 18 failed, 131 passed | 17/17 | 1 pass, 2 fail |
| 46348991986, `500b70b` (M6) | `@acme/app` 3 fail; payload and web not run | 149/149 | 17/17 | 1 pass, 2 fail |
| 46347901799, `88f8e99` (#83) | `@acme/app` 3 fail | 149/149 | 17/17 | 1 pass, 2 fail |

## 3. Deferred tests by workstream

Each table keeps the ids of its source file, so a result can be written back there. "Command" is copied from the source; where the source says a test file is still to be written, the row says so, and writing it is part of the job. Run from the repo root after `pnpm install --frozen-lockfile` unless the command says otherwise.

### 3.1 W0 to W5 (design, navigation, controls, auth, content)

These lanes ran their own suites before the owner's override. What remains is mostly device work (section 4) and the provider legs.

| Id | What it proves | Command or scenario | Status |
| --- | --- | --- | --- |
| W0-1 | Done-when: typecheck, lint, test and `verify:routes` pass | `pnpm typecheck && pnpm lint && pnpm test && pnpm verify:routes` | `pnpm test` FAIL on `2502aeb` (2.6, 2.7); the rest NOT VERIFIED on the merged code |
| W1-1 | Bento placement rule, red-green | `pnpm --filter @acme/ui test` (`packages/ui/bento/placement.test.ts`) | PASSED in lane, red-green recorded in W1/REVIEW.md (sha not recorded); `@acme/ui` 303/303 in CI on `2502aeb` |
| W1-2 | Native rendering of `grow-N` and `min-h-96/192/288` through Uniwind | Device pass | NOT VERIFIED (W1/REVIEW.md) |
| W2-1 | Shell, registry and rail tests | `pnpm turbo run test --force` | PASSED-on-`f78657f` (W2/PERF.md) |
| W2-2 | Android rail module | `./gradlew :atelier-navigation:compileDebugKotlin :atelier-navigation:testDebugUnitTest` (13 tests) | PASSED-on-`f0b6714` (W2/PERF.md) |
| W2-3 | Apple rail layout math | `swift test --package-path apps/mobile/modules/native-navigation` | CI job `swift-native-navigation` green on `2502aeb` |
| W2-4 | Drawer focus returns to the opener on the first close | Keyboard walk at 768 and 1440 px | NOT VERIFIED (W2/REVIEW.md item 3) |
| W3-1 | Theme, UI and story checks | `pnpm test`, `pnpm --filter storybook test` | PASSED-on-`7baa25a` (storybook 312/312, W3/PERF.md) |
| W3-2 | Web controls with a screen reader (VoiceOver, NVDA); Firefox and Safari; the customizable select drawn on screen; reduced motion on the drawer exit | Browser pass | NOT VERIFIED (W3/REVIEW.md) |
| W4-1 | Payload and Better Auth integration (bearer, JWKS, roles, bag merge) | `ATELIER_TEST_DATABASE_URL=… pnpm --filter @acme/payload test` | PASSED in lane (W4/PERF.md, re-run on better-auth 1.7.29); not run in CI since #80 (2.7) |
| W4-2 | `@acme/auth` client | `pnpm --filter @acme/auth test` | 30/30 in CI on `2502aeb` |
| W4-3 | Passkey ceremonies, Apple, Google, Resend mail, Bunny upload, `next start` serving requests, anything on Neon | Needs keys and a domain (section 5) | NOT VERIFIED (W4/INVENTORY.md) |
| W4-4 | Native Android passkey: Credential Manager reports `android:apk-key-hash:`; the passkey plugin's `origin` must list it | Physical Android | Open (W4/REVIEW.md); expect a failure until fixed |
| W4-5 | `migrate:down` of the initial Payload migration | `cd packages/payload && DATABASE_URL=… PAYLOAD_CONFIG_PATH=src/payload.config.ts npx payload migrate:down` on a scratch `_test` database (the package has no `migrate:down` script) | Known to fail (W4/REVIEW.md row 10, follow-up in W4/INVENTORY.md) |
| W5-1 | Bento edit and publish, model review and approval, seed idempotency, W5 migration down and up, `modelUpload.test.ts` (14), access matrix | `ATELIER_TEST_DATABASE_URL=… pnpm --filter @acme/payload test` | PASSED-on-`dd2da08` (W5/INVENTORY.md, gates log `/Volumes/QNX/work/atelier-w5-logs/gates-run3.out`); not run in CI since #80 |
| W5-2 | Bunny and Neon | Needs a Bunny zone and a Neon branch | NOT VERIFIED |

### 3.2 M0 to M4 (Medusa backend, sync, identity, admins, commerce)

| Id | What it proves | Command or scenario | Status |
| --- | --- | --- | --- |
| M0-1 | Medusa boots, migrates, seeds twice with no second write, serves `/health`, `/app` and the Store API | CI `medusa` job, boot probe | Green on `2502aeb` (run 46352935256) |
| M0-2 | A hand-made product bought through the Store API in Stripe test mode | Owner action O1 (section 5), then a Store API purchase on `pp_stripe_stripe` | NOT VERIFIED (P3-0/DECISIONS.md O1) |
| M1-1 | Product, variant and option sync; full sync twice changes nothing; Payload killed mid-sync; 50 products seeded with images | `DB_HOST=… PAYLOAD_SYNC_TEST_DATABASE=<name>_test pnpm --filter medusa test` (`payload-sync.spec.ts`) | PASSED-on-`3162db5` (29/29, `/Volumes/QNX/work/atelier-m1-logs/gates-3.out`); FAIL on `2502aeb` (2.6) |
| M2-1 | Better Auth token to Medusa customer; refused tokens; guest cart transfer; access matrix on both systems | `DB_HOST=… pnpm --filter medusa test` (`identity.spec.ts`) and the Payload integration test | PASSED-on-`9ec4d2b` (59/59, `/Volumes/QNX/work/atelier-m2-logs/gates-run3.out`); `identity.spec.ts` passes on `2502aeb` |
| M2-2 | Payload and Medusa together against one real Better Auth key, with a browser or device | `pnpm dev:stack`, sign in on web and in the app, compare bag and orders | NOT VERIFIED (M2/EVIDENCE.md) |
| M3-1 | Merchant walkthrough over HTTP against real Medusa and Payload | `DB_HOST=… pnpm --filter medusa test` (`merchant-walkthrough.spec.ts`) | PASSED-on-`fadff64` (66/66, `/Volumes/QNX/work/atelier-m3-logs/gates3.out`); FAIL on `2502aeb` (2.6) |
| M4-1 | Shipping and slots, tax fallback, promotions, inventory, returns and exchanges, quotes, samples, webhooks with a generated secret, the four failure cases, the sales-channel guard | `DB_HOST=… pnpm --filter medusa test` (`commerce.spec.ts`, `checkout.spec.ts`, `stripe-webhook.spec.ts`) | PASSED-on-`414d7d8` (106/106, M4/gates.txt); intermittent C1 (2.1) |
| M4-2 | The Stripe Tax leg | Owner action O1 plus Stripe Tax registrations | NOT VERIFIED (M4/README.md) |
| M4-3 | A webhook from a real Stripe account | Owner action O2, or `stripe listen` ([TEST-MODE.md](../../docs/release/TEST-MODE.md#stripe)) | NOT VERIFIED |
| M4-4 | Failed payment with a Stripe test card | M4 F5, once a test key exists | NOT VERIFIED |

### 3.3 M5: storefront on web and native

Source: `docs/evidence/M5/HANDOFF-TESTS.md`. Every item is NOT VERIFIED on the final head; "last seen" is history.

| Id | What it proves | Command | Status |
| --- | --- | --- | --- |
| T1 | Storefront suite against real Medusa and Payload: Payload content present, absent and down; guest purchase; promo; out of stock; declined then good payment; full slot; signed-in purchase with bag merge, orders, tracking, return, exchange; 401/404 on order, status and return routes | `cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier PAYLOAD_SYNC_TEST_DATABASE=atelier_m5_sync_test TEST_TYPE=integration:http node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --forceExit integration-tests/http/storefront.spec.ts` | NOT VERIFIED (7/7 on `a1a4daf` before the merge of main); FAIL on `2502aeb` (2.6) |
| T2 | Medusa's whole suite | `cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier PAYLOAD_SYNC_TEST_DATABASE=atelier_m5_sync_test pnpm test` | NOT VERIFIED |
| T3 | Payload DB tests: M5 migration up, down, up; wishlist endpoints (toggle, 401, 400, 413, six concurrent toggles, REST matrix) | `cd packages/payload && ATELIER_TEST_DATABASE_URL=postgresql://atelier@localhost:54329/atelier_m5_payload_test node --test --test-concurrency=1 src/__tests__/integration.test.ts src/__tests__/content.integration.test.ts src/__tests__/wishlists.integration.test.ts` | NOT VERIFIED (54/54 before the merge) |
| T4 | Payload unit tests (wishlist rules, revalidation tags) | `pnpm --filter @acme/payload test` | NOT VERIFIED (188/188 before the merge) |
| T5 | `packages/commerce` unit tests (no money field in any body, bag persistence, refusals) | `pnpm --filter @acme/commerce test` | NOT VERIFIED in the source; 47/47 in CI on `2502aeb` |
| T6 | `packages/app` Node tests, then the jest-expo render tests | `pnpm --filter @acme/app test` | NOT VERIFIED; FAIL on `2502aeb` (2.7) |
| T7 | Commerce screen stories with play functions | `pnpm --filter storybook test` | NOT VERIFIED (329/329 earlier); not in CI |
| T8 | `/api/revalidate` (secret, tags, handle rule) | `pnpm --filter web test` | NOT VERIFIED; not run in CI since #80 (2.7) |
| T9 | Medusa revalidate sender (https and secret length in production, `redirect: 'error'`) | `cd apps/medusa && TEST_TYPE=unit node --experimental-vm-modules node_modules/jest/bin/jest.js src/__tests__/storefront-cache.unit.spec.ts` | NOT VERIFIED |
| T10 | CI on the final head | `gh pr checks <pr>` | NOT VERIFIED |
| M1 | Snapshot chain after the merge of main | Section 2.4 | NOT VERIFIED |
| M2 | `packages/commerce` holds #63's provider and M5's storefront client; both test sets run | `pnpm --filter @acme/commerce test` | NOT VERIFIED |
| M3 | T1 on #73's Postgres modules instead of the in-memory defaults | T1 | NOT VERIFIED |
| B1 | Native compile-only builds with `@stripe/stripe-react-native` 0.81.0 | Section 4.4 compile-only command | NOT VERIFIED |
| B2 | `expo install --check` accepts 0.81.0 | `cd apps/mobile && npx expo install --check` | NOT VERIFIED |
| S1 | Stripe test mode on web: `4242 4242 4242 4242` guest and signed in; `4000 0000 0000 0002` declined; `4000 0025 0000 3155` returns through `/checkout/confirm-order?redirect_status=succeeded` | Set `STRIPE_API_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `pnpm --filter medusa seed`, `pnpm dev`, buy at `/checkout` | NOT VERIFIED |
| S2 | PaymentSheet on iOS and Android with the same cards | `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` set; a dev build on a simulator and a phone | NOT VERIFIED |
| S3 | Revalidation end to end: edit a product in Medusa and in Payload, `/products/<handle>` changes without a deploy | `STOREFRONT_REVALIDATE_URL` and `REVALIDATE_SECRET` on Medusa, Payload and web; `pnpm build && pnpm start` in `apps/web` | NOT VERIFIED |
| S4 | Device checklist D1 to D11 | Section 4 | NOT VERIFIED |

### 3.4 M6: spatial hookup

Source: `docs/evidence/M6/HANDOFF-TESTS.md`. Nothing was run; every item is NOT VERIFIED. The U-rows name test files to write.

| Id | What it proves | Command | Status |
| --- | --- | --- | --- |
| U1 | `slotTexturesForVariant` picks the row by option value id, falls back to the legacy value string, `url: null` for unmapped slots | `pnpm --filter @acme/commerce test` (write `storefront/spatial.test.ts`) | NOT VERIFIED |
| U2 | `scaleCheck` / `describeScaleCheck`: within 2%, mismatch per axis, `no-dimensions`; `length` maps to depth | same | NOT VERIFIED |
| U3 | `resolveRoom`: merges repeats, caps a line at 8, skips a missing product or a material with no variant, caps at 60 lines | same (write `storefront/room-bag.test.ts`) | NOT VERIFIED |
| U4 | `bagStore.addRoomToBag`: creates a cart, one `addLines` call, `added` equals the piece delta, a refusal returns `ok: false` and leaves the cart unchanged | same (extend `storefront/commerce.test.ts`) | NOT VERIFIED |
| U5 | `payloadRoomSource` rejects ids outside `[A-Za-z0-9-]{1,64}` before any fetch; maps 401/403/404 | same | NOT VERIFIED |
| U6 | `productDetail` carries `optionValueIds` and `materialMappings`; `variantOptionsFor` drives U1 | `pnpm --filter @acme/app test -- product-detail` | NOT VERIFIED |
| U7 | `selectionStore` keeps 40 products, drops the oldest, ignores a repeat | `pnpm --filter @acme/commerce test` | NOT VERIFIED |
| I1 | `POST /store/carts/:id/room-lines` adds every line in one workflow; one out-of-stock variant fails the request and leaves the cart | `pnpm --filter medusa test` with `DB_HOST` (add a case to `integration-tests/http/storefront.spec.ts`) | NOT VERIFIED |
| I2 | The route rejects a malformed cart id, more than 60 lines, a duplicate variant, quantity 0 or 9, a variant outside the web channel | same | NOT VERIFIED |
| I3 | A customer's cart refuses `room-lines` without that customer's token (404) and accepts it with the token; a guest cart needs none | same | NOT VERIFIED |
| I4 | `materialMappings.optionValue` rejects a value that is not an `option-values.medusaId` of the product's options | `pnpm --filter @acme/payload test -- content.integration` (update the two cases near line 230 that still send `ivory-boucle`) | NOT VERIFIED |
| I5 | `modelFit` reads Medusa's dimensions: match, mismatch, none, Medusa down, Medusa not configured | same, with a stub Medusa | NOT VERIFIED |
| I6 | Storefront spec still passes with `room-lines` in `middlewares.ts` | `pnpm --filter medusa test` with `DB_HOST` | NOT VERIFIED |
| D1 to D6 | Browser, device and admin checks | Section 4 | NOT VERIFIED |

M6's source gives `pnpm --filter medusa test:integration:http` for I1, I2 and I6; that script does not exist in `apps/medusa/package.json`. Use `pnpm --filter medusa test` with `DB_HOST` set, or the direct jest command from M5 T1.

### 3.5 M7: operations

Source: `docs/evidence/M7/HANDOFF-TESTS.md`. Every item is NOT VERIFIED. Unit specs run without `DB_HOST`; integration specs need it.

| Id | What it proves | Command or scenario | Status |
| --- | --- | --- | --- |
| U1 to U9 | `src/reconcile/diff.ts`: no findings when equal; `missing_in_payload`; `orphaned_in_payload` with and without `medusa_id`; missing and extra variant ids; title mismatches; a null Medusa title against the sync's id title is no finding; shuffled inputs give the same findings in order | Write `apps/medusa/src/__tests__/reconcile-diff.unit.spec.ts`; `pnpm --filter medusa test` | NOT VERIFIED |
| I1 | `db:migrate` creates `payload_reconcile_report` and its index; a second migrate is a no-op | Write `apps/medusa/integration-tests/http/reconcile.spec.ts` on `medusaIntegrationTestRunner`, Payload from `integration-tests/payload/harness.ts` | NOT VERIFIED |
| I2 | Seeded catalog, full sync, reconcile: one report, `succeeded`, zero findings | same | NOT VERIFIED |
| I3 | Delete a Payload document, add one by hand, edit a variant title, reconcile: `drift`, one finding of each kind | same | NOT VERIFIED |
| I4 | After I3, Payload and Medusa counts unchanged (the reconcile writes nothing) | same | NOT VERIFIED |
| I5 | Payload stopped mid-run: `failed`, `error` set, no exception | same | NOT VERIFIED |
| I6 | `PAYLOAD_SERVER_URL` unset: `not_configured` | same | NOT VERIFIED |
| I7 | Two runs at once: one report, the other `skipped` | same | NOT VERIFIED |
| I8 | More than 1,000 findings: 1,000 stored, `truncated`, counts complete | same | NOT VERIFIED |
| I9 | A row older than 90 days is pruned on the next run | same | NOT VERIFIED |
| I10 | `GET /admin/payload/reconcile` without an admin token: 401 | same | NOT VERIFIED |
| I11 | `?limit=0`, `?limit=500`, `?limit=abc`: 1, 100 and 30 reports at most | same | NOT VERIFIED |
| I12 | `/admin/payload/reconcile/precon_bad` and an unknown well-formed id: 404 | same | NOT VERIFIED |
| I13 | `POST`, `PUT`, `DELETE` on either route: 404 | same | NOT VERIFIED |
| I14 | `medusa develop` logs `reconcile-payload` registered with `17 3 * * *` in worker or shared mode | `pnpm --filter medusa dev`, read the boot log | NOT VERIFIED |
| M1 | `pnpm dev:stack` from a fresh clone: :3000, :5174, :9000 and :8081 answer | Section 1 | NOT VERIFIED |
| M2 | `pnpm --filter medusa reconcile` prints the report id and state | as written | NOT VERIFIED |
| M3 | Medusa Admin, Settings, Payload shows the Nightly check panel for each state | Browser | NOT VERIFIED |
| M4 | The runbook commands (`curl $PAYLOAD_SERVER_URL/auth/ok`, `curl $BETTER_AUTH_JWKS_URL`, `pg_dump`, `pg_restore`) on staging | Needs a staging environment | NOT VERIFIED |
| M5 | Neon point-in-time restore of a staging branch, then a reconcile: the drift matches the restored moment; a full sync clears it | Needs Neon | NOT VERIFIED |
| C1 | `commerce.spec.ts` pg errors | Section 2.1 | NOT VERIFIED |
| D1 | Drill: Payload down during sync, then the nightly report | Prompt 3 section 8 | NOT VERIFIED |
| D2 | Drill: duplicate Stripe webhook (resend the same event) | `stripe events resend <evt_id>` against the Medusa endpoint, or NOREDIS item 2 | NOT VERIFIED |
| D3 | Drill: replayed product event | Prompt 3 section 8 | NOT VERIFIED |
| D4 | Drill: expired Better Auth token against `/store/identity/me` | M2's `identity.spec.ts` covers the HTTP case; the drill is against a running stack | NOT VERIFIED |

Prompt 3 section 8 also lists "Medusa down during browse" as a failure drill; no evidence file records it. Add it as D5.

### 3.6 NOREDIS: Medusa on Postgres only

Source: [ADR 0013, Verification](../../docs/adr/0013-medusa-on-postgres-only.md#verification). Setup: Postgres 13 or newer, a role that can create databases, nothing on 6379, ports 9411, 9412 and 9413 free. All items are in `apps/medusa/integration-tests/infra/postgres-only.spec.ts`. Run one item with `cd apps/medusa && TEST_TYPE=integration:infra DB_HOST=… node --experimental-vm-modules node_modules/jest/bin/jest --runInBand --forceExit integration-tests/infra/postgres-only.spec.ts -t "^1\. "`.

| Id | What it proves | Status |
| --- | --- | --- |
| 1 | Six parallel checkouts on the last unit across servers A and B sell one; stocked 1, reserved 1 | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 2 | A Stripe webhook signed with a generated `whsec_` completes the cart once; two replays change nothing | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 3 | An event emitted with no worker is delivered once W starts; an event whose worker dies mid-subscriber is redelivered after the heartbeat | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 4 | A workflow resumes through its persisted retry job after A and W die; an async step whose process dies times out on W and compensates | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 5, 5b | A failing subscriber runs 3 times with at least 1 s backoff, then dead-letters to `medusa-events-failed`; scheduled jobs (M4's included) are registered, an interval job runs once per slot across a W restart | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 6 | Two `execute()` holders never overlap; a workflow started on A finishes on W and A hears it over LISTEN/NOTIFY; cache set, cleared and tag-cleared across A and B | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 7 | An `execute()` lock frees when its holder dies; an expired `acquire()` of a dead owner is taken; cache survives a restart | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 8 | Under 300 concurrent requests, connections stay within the bound (doc mismatch, 2.3 (c)) | NOT VERIFIED (PASSED-on-`2fdee84`) |
| 9 | A staff token from `POST /auth/user/emailpass` survives a restart of A and works on B | NOT VERIFIED (PASSED-on-`2fdee84`) |
| HTTP | `checkout`, `commerce`, `stripe-webhook`, `identity`, `payload-sync`, `merchant-walkthrough` on the Postgres modules in-process | NOT VERIFIED (123/123 on `2fdee84`); three of them FAIL on `2502aeb` (2.6) |

Tests NOREDIS listed as next. None exists; each is NOT VERIFIED.

| Id | Scenario | Where | Run |
| --- | --- | --- | --- |
| N1 | A grouped release whose pg-boss insert fails rolls back; the `medusa_infra.event_group` rows remain and a second release publishes them once (force the failure by revoking `insert` on `medusa_jobs.job` for a test role, or dropping the queue partition) | `postgres-only.spec.ts`, new `describe("3b. grouped events")` | `pnpm --filter medusa test:infra -t "3b"` |
| N2 | Two concurrent `releaseGroupedEvents` for one group publish each event once | same | same |
| N3 | Terminate the LISTEN backend (`select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'medusa-infra-listen'`), NOTIFY during the backoff; exactly one `medusa-infra-listen` session afterwards, the waiting server notified once | item 6 | `pnpm --filter medusa test:infra -t "^6\. "` |
| N4 | A save that overruns its 2-second lease does not delete the next holder's lease (review D1) | unit test on `PostgresDistributedTransactionStorage` with a real pool | `pnpm --filter medusa test` with `DB_HOST` |
| N5 | `numberOfExecutions: 2` runs twice in total across three worker restarts and is never queued again (review D3, D4) | `5b` | `pnpm --filter medusa test:infra -t "5b"` |
| N6 | A waiter past its `timeout` gets "Timed-out acquiring lock." and its connection returns to the pool; no `pg_advisory_xact_lock` wait left in `pg_stat_activity` (review D6) | item 7 | `pnpm --filter medusa test:infra -t "^7\. "` |
| N7 | `POST /auth/session` answers 400/`not_allowed` on a process with `NODE_ENV=production` (needs every production variable, `apps/medusa/src/env.ts`) | infra suite, a fourth process | `pnpm --filter medusa test:infra` |
| N8 | Expired rows in each `medusa_infra` table are swept in one pass; two sweepers never both run (make `SWEEP_MS` configurable for the test) | infra suite | `pnpm --filter medusa test:infra` |
| N9 | 1,200 events from `seedCatalog` drain within 60 s on one worker (timing assertion on `eventQueueDrained`) | `payload-sync` HTTP spec | `pnpm --filter medusa test` with `DB_HOST` |

Needs an environment the lane did not have:

| Id | Item | How |
| --- | --- | --- |
| E1 | Webhook from a real Stripe test account | Deploy, register `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe`, send a test event from the dashboard, send it again; order and payment unchanged |
| E2 | Neon pooler and direct host | `DATABASE_URL` on `-pooler`, `DATABASE_URL_UNPOOLED` direct; one server and one worker; item 6's notification scenario and item 8's load; compare connection counts with [medusa-postgres.md](../../docs/runbooks/medusa-postgres.md) |
| E3 | Neon scale-to-zero | Let the compute suspend with no worker, emit an event, start a worker: delivered once. With a worker running the compute stays awake (0.5 s polling) |
| E4 | Split server and worker on a real host | One `MEDUSA_WORKER_MODE=worker` and two `server` from one build; start one first when a release adds a payment provider (F6) |

### 3.7 W7: Spaces and Showroom

Source: `docs/evidence/W7/HANDOFF-TESTS.md`. Payload items need `ATELIER_TEST_DATABASE_URL`.

| Id | What it proves | Command | Status |
| --- | --- | --- | --- |
| U1 | `rotatedExtent`, `keepInside`, `overlapping`, `roomBagLines`, `toPayload`/`fromPayload`, `parseFeetInches` (`13' 6"`, `13′ 6″`, `13 ft 6 in`, `162"`, `13.5`, rejects `abc`), `formatFeetInches(4115)` is `13′ 6″` | Write `packages/app/spaces/room.test.ts`; `node --test packages/app/spaces/room.test.ts` | NOT VERIFIED |
| U2 | Editor store: invalid length changes text only; valid refits; `MAX_PLACEMENTS`; step 90 never yields 15; edits in flight survive `saved` | Write `packages/app/spaces/editor-store.test.ts`; `node --test …` | NOT VERIFIED |
| U3 | Rooms client: 401 `signed-out`, 403 `entitlement_required` to `limit`, 404 `not-found`, 400 `invalid`, thrown fetch `offline`, POST vs PATCH by `id` | Write `packages/app/spaces/rooms-client.test.ts` | NOT VERIFIED |
| U4 | `initialChoice` and `variantLabel` | Write `packages/app/storefront/picked-variant.test.ts` | NOT VERIFIED |
| U5 | `showroomRoom` drops imageless stops, reads `widthM`, keeps pieces with `model: null` | Write `packages/app/showroom/model.test.ts` | NOT VERIFIED |
| U6 | `arcSlots`: neighbours at least `GAP_M` apart, within ±50°, facing the origin | Write `packages/spatial/showroom/layout.test.ts` | NOT VERIFIED |
| U7 | Measured room: metres to whole mm, width and depth clamped 1000 to 30000, height 1000 to 8000 | Write `packages/app/spaces/measure/measured-room.test.ts` | NOT VERIFIED |
| U8 | `placementProblems`: centre outside, fractional or negative rotation, 15° at step 90 | Write `packages/payload/src/rooms/rules.test.ts`; `pnpm --filter @acme/payload test` | NOT VERIFIED |
| U9 | `handleFromPath` | Write `packages/app/content/product-route.test.ts` | NOT VERIFIED |
| I1 | One room for Free (201), the second 403 `entitlement_required`, two parallel creates give one 201 | Extend `packages/payload/src/__tests__/integration.test.ts` | NOT VERIFIED |
| I2 | No cross-customer read, PATCH or DELETE; a designer reads only while `sharedWithDesigner`; `sharedAt` set and cleared by the server; `where[owner.email]` refused | same | NOT VERIFIED |
| I3 | A body `owner` naming someone else is ignored for non-admins | same | NOT VERIFIED |
| I4 | PATCH `rotationDeg: 15` is 400 on Free; `xMm` past the width is 400 | same | NOT VERIFIED |
| I5 | `showroom-rooms`: anonymous reads published only; customers cannot create; designers can | same | NOT VERIFIED |
| I6 | Access matrix rows for `room-projects` and `showroom-rooms` | `cd packages/payload && node --test src/__tests__/access-matrix.test.ts` | PASSED locally, 128/128, 2026-11-29, sha not recorded |
| I7 | Migration up on an empty database, status shows the W7 migration, down drops both collections' tables | `DATABASE_URL=… pnpm --filter @acme/payload migrate`, then `migrate:status`, then `cd packages/payload && DATABASE_URL=… PAYLOAD_CONFIG_PATH=src/payload.config.ts npx payload migrate:down` | NOT VERIFIED (applied once while generating; no down) |
| B1 to B9 | Browser checks (section 4.7) | Playwright or Argent on Chromium | NOT VERIFIED |
| N1 | iOS compile-only build | Section 4.4 | NOT VERIFIED |
| N2 | Android compile-only build | Section 4.4 | NOT VERIFIED |
| N3 | `NSCameraUsageDescription` covers AR placement and room measuring | Owner wording (section 5) | NOT VERIFIED |
| P1 | AR placement and measure FPS (Instruments on iPhone; Android GPU profiler on a mid-range phone; 10-minute thermal run) | Device pass | NOT VERIFIED |
| P2 | Floor plan drag with 20 and 60 pieces: React Profiler commit time, RN perf monitor UI and JS fps | Device pass | NOT VERIFIED |
| P3 | Configurator orbit: Chrome performance trace, `renderer.info` draw calls | Browser | NOT VERIFIED |
| P4 | Immersive Showroom: `metavr` perf trace on Quest 2 with a 6-piece room | Quest | NOT VERIFIED |
| P5 | Web bundle against budgets | `node docs/perf/scripts/web-sizes.mjs apps/web .next` against `docs/perf/budgets.json` | NOT VERIFIED |

### 3.8 W8: Inbox and consultations

Source: `docs/evidence/W8/HANDOFF-TESTS.md`. No tests were written; every item is NOT VERIFIED. Setup: `DATABASE_URL=postgresql://atelier@localhost:54329/atelier_w8_payload_test` migrated with `pnpm db:migrate`; users of each role from `packages/payload/src/seed/staff.ts` plus two customers; for quotes a seeded Medusa, `MEDUSA_ADMIN_API_KEY` and a customer linked through `users.medusaCustomerId` (or stub `fetch` in `medusa-admin.ts`); for calls a Fishjam sandbox app or a stubbed `@fishjam-cloud/js-server-sdk`. Write the Payload tests in `packages/payload/src/__tests__/inbox.integration.test.ts` and run them with `pnpm --filter @acme/payload test`; client tests in `packages/app/inbox/*.test.ts` with `pnpm --filter @acme/app test`. Fix 2.6 first, since `notify.ts` is W8's.

| Id | What it proves | Status |
| --- | --- | --- |
| 1 | Customer A gets 404 on customer B's `/conversations/:id/summary`, `/messages`, `/stream` | NOT VERIFIED |
| 2 | An unassigned sales rep gets 404 on the same; the assigned one 200 | NOT VERIFIED |
| 3 | `GET /payload-api/messages` is empty for every role but admin, with `where` and `depth=2` | NOT VERIFIED |
| 4 | `/conversations` and `/quotes` list only the reader's rows; `depth=1` leaks no other email | NOT VERIFIED |
| 5 | A customer lists open future slots and their own bookings; no `fishjamRoomId`, `customerPeerId`, `staffPeerId` | NOT VERIFIED |
| 6 | A customer cannot create a slot (403); a designer's body naming another `staff`, a `customer` or `status: booked` creates an open slot owned by the designer | NOT VERIFIED |
| 7 | No non-admin PATCH sets `customer`, `status` or `fishjamRoomId` | NOT VERIFIED |
| 8 | `POST /conversations/:id/assign` is 403 for customers, sales reps, designers; ops and admin assign only to a sales rep or designer | NOT VERIFIED |
| 9 | After reassignment the old advisor's stream gets `event: gone` and closes | NOT VERIFIED |
| 10 | `POST /conversations/start` with `topic: design` picks the designer with the fewest open threads | NOT VERIFIED |
| 11 | Message limits: 4000 characters (400), 32 KiB (413), unreadable product (400), foreign room project (400), 21st message in a minute (429) | NOT VERIFIED |
| 12 | A message reaches the other participant's stream within 1 s (LISTEN/NOTIFY), within 30 s with LISTEN down | NOT VERIFIED |
| 13 | `?after=<iso>` replays then stays open; the stream closes with `event: reconnect` after 4 minutes | NOT VERIFIED |
| 14 | A rolled-back message never reaches a stream | NOT VERIFIED |
| 15 | `POST /quotes/build`: draft order for the customer's `medusaCustomerId` and a quote card; 403 for customers and unassigned designers; 400 for a variant outside Payload's catalog; 409 with no Medusa link | NOT VERIFIED |
| 16 | `POST /quotes/:id/accept`: records and deletes the draft; second accept 200 with the same quote; another customer 404; withdrawn, expired or changed-total 409; `bagStore.add` puts every line in the cart | NOT VERIFIED |
| 17 | Two concurrent accepts record one acceptance and one system message | NOT VERIFIED |
| 18 | A failed Payload write after the draft is created deletes the draft | NOT VERIFIED |
| 19 | Two customers booking one slot: one 201, one 409 | NOT VERIFIED |
| 20 | Join: 404 to anyone but the two participants (admins included), 409 outside the window, `{ fishjamId, peerToken }` inside; no management token or room id in the answer | NOT VERIFIED |
| 21 | A second join deletes the previous peer first | NOT VERIFIED |
| 22 | Customer cancel reopens the slot; advisor cancel marks it cancelled and deletes the Fishjam room | NOT VERIFIED |
| 23 | Push tokens: non-Expo token rejected; a token moves between accounts; newest 10 kept; `DeviceNotRegistered` deletes the row | NOT VERIFIED |
| 24 | `publicLeaks` reports `EXPO_PUBLIC_FISHJAM_MANAGEMENT_TOKEN`, `NEXT_PUBLIC_MEDUSA_ADMIN_API_KEY`, `EXPO_PUBLIC_EXPO_ACCESS_TOKEN` (extend `src/__tests__/env.test.ts`) | NOT VERIFIED |
| 25 | SSE parser in `use-conversation.ts`: split frames, multi-line `data:`, `: ping`, `retry:` | NOT VERIFIED |
| 26 | `merge` keeps one copy per id, ordered by `createdAt` | NOT VERIFIED |
| 27 to 31 | Device scenarios (section 4) | NOT VERIFIED |

### 3.9 W9: Studio+ remainder

W9 merged as #86 (`f36d861`). It adds the lighting simulation, standard and high-resolution design exports, the `materials.premium` and `showroom-rooms.premium` flags, and the premium presentation endpoint. Its 30 deferred items are in [evidence/W9/HANDOFF-TESTS.md](evidence/W9/HANDOFF-TESTS.md), and its device checks are in [evidence/W9/DEVICES.md](evidence/W9/DEVICES.md). All of them are NOT VERIFIED.

| Group | Ids | What they prove | Command |
| --- | --- | --- | --- |
| Payload integration | P1 to P17 | Server gates: premium finish 403 for Free (grandfathered after a lapse), lighting 403 for Free, room cap, export auth and 150 vs 300 DPI, piece export, premium presentation 401/403, migration up/down and no drift | `ATELIER_TEST_DATABASE_URL=… pnpm --filter @acme/payload test` |
| Unit | U1 to U8 | Lighting model, room serialisation, error mapping, `addRoomDocToBag`, pHYs DPI chunk, plan and piece renders | `pnpm --filter @acme/app test`, `pnpm --filter @acme/payload test` |
| End to end and deploy | E-rows | Free vs Studio+ in the configurator and room editor, export downloads, the Vercel function trace includes `canvaskit.wasm` and `Archivo-Variable.ttf` | See the file |

Already on main before W9: #64 (entitlements and RevenueCat sync) and #70 (billing). `@acme/billing` 22/22 and `@acme/entitlements` 52/52 passed in CI on `2502aeb`. The RevenueCat webhook, idempotency and reconcile tests live in the Payload integration test, which has not run in CI since #80 (see 2.7). The W9 done-when is a device item (section 4.8).

### 3.10 CI items

| Id | Item | Status |
| --- | --- | --- |
| CI1 | `ci` package test step is `continue-on-error` | Open (2.5) |
| CI2 | `medusa test` step is `continue-on-error` | Open (2.5) |
| CI3 | `medusa test:infra` step is `continue-on-error` | Open (2.5) |
| CI4 | The live adapter test in the boot probe is warn-only | Open (2.2, 2.5) |
| CI5 | `pnpm --filter … test` bails at the first failing package, so later packages report nothing | Open (2.7) |
| CI6 | `apps/mobile`, `apps/admin-vite` and `apps/storybook` tests are outside the `ci` filter; Storybook browser tests run nowhere in CI | Open (release/TESTING-STRATEGY.md, gaps 1 and 4) |
| CI7 | No top-level `permissions: contents: read` in `ci.yml` | Open (NOREDIS F5) |
| CI8 | `expo export --platform web` fails in `skia-wasm@0.1.0` (`dist/lib/index.js:2311`); not in the CI matrix | Open (M6/REVIEW.md) |
| CI9 | Native builds never run in CI; only `expo export` and an Android `prebuild` | By design; covered by section 4.4 |

## 4. The device pass

Run this after sections 2 and 3 are green. Each row names its source; write the result back there.

### 4.1 Done-when per workstream

The specs are `~/Downloads/atelier-starter-pack/ATELIER-MASTER-PROMPT-v2.md` (section 7, W0 to W9) and `~/Downloads/ATELIER-PROMPT-3-MEDUSA.md` (section 7, M0 to M7). These files are outside the repo; the in-repo copy of the program prompt is [spec/prompts/MASTER_PROMPT_V5.md](spec/prompts/MASTER_PROMPT_V5.md).

| Lane | Done when (quoted) | What still proves it | Status |
| --- | --- | --- | --- |
| W0 | "`pnpm typecheck`, `lint`, `test` and the new `verify:routes` pass; skills load by path; no NYC-MON product text remains." | W0-1 | FAIL on `2502aeb` (`pnpm test`, 2.6, 2.7) |
| W1 | "the brief, three directions and store contract are approved; `docs/motion/GRAMMAR.md` exists; one GSAP and Lenis ticker is proven in the browser; the award-bar table is filled with evidence." | W1 evidence; native capture rows in 4.5 and 4.6 | Web PASS (W1/DEVICES.md); native NOT VERIFIED |
| W2 | "posture fixtures pass (folded, open, tablet, split-screen); captures show right rail, left drawer and the 20 and 40 spacing on each platform; tab bar and rail never appear together; VoiceOver, TalkBack and keyboard reach every item." | W2/DEVICES.md, every row | NOT VERIFIED |
| W3 | "no styled-view imitation of a control remains on a platform that has the native one; the token map has a contrast report in `docs/design/CONTRAST.md`." | W3/DEVICES.md rows on screen | NOT VERIFIED on device |
| W4 | "a customer signs in with passkey, Apple, Google and email on web and native against one Payload; staff sign in to the admin by role; the JWKS endpoint answers correctly; an access matrix test covers every collection and role." | W4-3, W4-4, W4/DEVICES.md | Server side PASS in lane; providers and devices NOT VERIFIED |
| W5 | "a merchant with no code access edits the home page, reorders a bento, publishes, and sees it on web and in the app; swaps a product's model, approves it, and sees it on the web product page, the native configurator and AR after one refresh; port NYC-MON's `modelUpload.test.ts` and it passes." | W5/DEVICES.md; the configurator and AR rows in W7 | Integration PASSED-on-`dd2da08`; on screen NOT VERIFIED |
| W6 | "a guest and a signed-in customer each complete a purchase in Stripe test mode on web, iOS and Android; a promo code, an out-of-stock variant, a failed payment and a return each behave correctly under test." | Delivered by M5: T1, S1, S2, M5 D1 to D11 | NOT VERIFIED |
| W7 | "one product goes from product page to configurator to AR to bag on a physical iPhone and a physical Android phone, recorded; a saved room reloads identically on a second device." | 4.2 and 4.3 W7 rows, recorded | NOT VERIFIED |
| W8 | "a customer and a staff account complete a booked video call across two devices and a quote becomes an order." | W8 scenarios 27 and 28 | NOT VERIFIED |
| W9 | "sandbox purchase, restore, expiry and refund each change access correctly on iOS and Android." | 4.8 | NOT VERIFIED |
| M0 | "the backend boots locally and in CI, the admin loads, and a product created by hand can be bought through the Store API in Stripe test mode." | M0-1 (CI boot green), M0-2 | Stripe leg NOT VERIFIED |
| M1 | "creating, editing and deleting a product, variant or option in Medusa is reflected in Payload; running the full sync twice changes nothing; killing Payload mid-sync and restarting leaves no duplicates and no orphans; all 50 products are seeded with images." | M1-1, M1 device row | PASSED-on-`3162db5`; FAIL on `2502aeb` (2.6) |
| M2 | "a customer signs in once on web and on native and sees the same bag and orders on both; a forged, expired or wrong-audience token is rejected; the access matrix test covers customer, staff and anonymous on both systems." | M2-1, M2-2 | HTTP PASSED-on-`9ec4d2b`; web plus native NOT VERIFIED |
| M3 | "a merchant with no code access adds a product in Medusa, follows the link, adds copy, images and a 3D model in Payload, and sees the finished product page, recorded end to end." | M3-1 (scripted walkthrough and screenshots, allowed by the owner, M3 DECISIONS D9) | PASSED-on-`fadff64`; FAIL on `2502aeb` (2.6) |
| M4 | "each item has a passing test and a recorded run; an oversold variant, a full delivery slot, an expired promo and a failed payment each behave correctly." | M4-1 to M4-4 | PASSED-on-`414d7d8` except Stripe legs |
| M5 | "a guest and a signed-in customer each complete a purchase in Stripe test mode on web, iOS and Android; product pages render correctly with Payload content present and absent; web vitals and the 60 fps gate from the master prompt still pass." | T1, S1, S2, M5 D1 to D11 | NOT VERIFIED |
| M6 | "changing fabric on the product page changes price, stock and the 3D material together; a saved room goes to checkout in one tap." | M6 D1 to D4 | NOT VERIFIED. AR does not retexture by fabric yet (W7 DECISIONS D4), so "AR placement retextures for the picked variant" is expected to fail |
| M7 | Prompt 3 gives M7 no done-when line. Its items: a nightly reconcile that reports drift and deletes nothing; deploy topology, variables, secrets, backups and three runbooks; a one-command local run | M7 U, I and M rows | NOT VERIFIED |

Prompt 3 section 8 adds, for every M lane: end-to-end tests against a real Medusa and a real Payload on throwaway Neon branches, never mocks; the failure drills (Payload down during sync, Medusa down during browse, duplicate webhook, replayed event, expired token); the master prompt's capture matrix and accessibility checks. Master prompt section 8 sets the capture matrix for every screen (compact phone, foldable folded and open, tablet, desktop, web at 320 and 1440, light and dark) and accessibility on every screen (VoiceOver, TalkBack, keyboard, reduced motion, 200% text).

### 4.2 Physical iPhone

Needs a signed development build on the phone (`cd apps/mobile && npx expo run:ios --device`) and the phone on the same network as the Mac running `dev:stack`.

| Source | Check |
| --- | --- |
| W7 done-when | One product from product page to configurator to AR to bag, screen-recorded |
| W7 DEVICES | AR: a floor piece lands on a detected floor at true size (tape-measure the sofa's width against its declared width) |
| W7 DEVICES | AR: a wall piece (`arPlacement = wall`) seats flat against a wall, front out |
| W7 DEVICES | AR: drag moves along the surface; two-finger twist turns it in the fingers' direction |
| W7 DEVICES | AR: covering the camera shows the tracking hint and disables placement; the placed piece stays |
| W7 DEVICES | AR: backgrounding stops the camera; returning shows Resume |
| W7 DEVICES | AR: "Save a photo" asks for photo access once and saves; "Add to bag" adds one line |
| W7 DEVICES | AR measure: width and depth within 2% of a tape on a 4 m wall; the editor opens with those values and "Measured in AR" |
| W7 DEVICES | AR primer before the camera prompt; "Not now" goes back; denying the camera shows the Settings link |
| W7 P1, DEVICES | AR placement and measure at 60 fps (Instruments, Core Animation FPS); 10-minute thermal run |
| M6 D3 | AR placement applies the picked variant's material (expected to fail: W7 D4) |
| W8 27 | iPhone customer and web designer: start a design conversation, share a product and a room project, the designer builds a quote, the customer accepts it, the lines appear in the bag, checkout places the order, it appears in Medusa Admin |
| W8 28, DEVICES | Booked Fishjam call, iPhone plus web and iPhone plus Android: join 10 minutes before, video and audio both ways, camera and mute toggles, leave and rejoin |
| W8 29, DEVICES | With the app in the background, a designer's message raises a push; tapping opens the thread (simulators have no push token; needs the EAS project id) |
| W8 30 | Airplane mode during an open thread: "Reconnecting…", then the messages sent meanwhile |
| W8 DEVICES | Inbox list, new conversation, thread with product, room and quote cards; live SSE updates (`expo/fetch`); camera and microphone prompts and the denial message |
| M5 D3, D5, D6, S2 | PaymentSheet on a Stripe test key: `4242 4242 4242 4242`; declined `4000 0000 0000 0002` keeps bag and window with the copy deck's error; 3-D Secure `4000 0025 0000 3155` returns to `spatialstarter://checkout/confirm-order` |
| M5 D10, W7 | 60 fps scroll on the product page and checkout; floor plan drag with 20 pieces |
| W4b DEVICES | Passkey enrolment and sign-in through the platform sheet (needs `EXPO_PUBLIC_PASSKEY_RP_ID` and the domain's `apple-app-site-association`) |
| W4b DEVICES | Sign in with Apple: system sheet, first-time name, returning sign-in |
| W4b DEVICES | Bearer token in the Keychain survives a restart; sign-out removes it |
| W9 | Sandbox purchase, restore, expiry and refund (4.8) |

### 4.3 Physical Android phone

Needs a debug build (`cd apps/mobile && npx expo run:android --device`) and `adb reverse` for :3000 and :9000, or LAN URLs.

| Source | Check |
| --- | --- |
| W7 done-when | One product from product page to configurator to AR to bag, screen-recorded |
| W7 DEVICES | Every AR row from 4.2 (floor, wall, drag and twist, tracking loss, background, photo and bag, measure within 2%, primer and denial) |
| W7 P1 | AR FPS with the Android GPU profiler on a mid-range phone; 10-minute thermal run |
| M6 D3 | AR applies the picked variant's material (expected to fail: W7 D4) |
| W8 28 | Customer books a slot on Android; designer on web; both join; video and audio both ways |
| W8 29, DEVICES | Push with the app in the background and tap-to-open |
| W8 DEVICES | Inbox list, thread, cards, SSE live updates, permission prompts |
| M5 D3, D5, D6, S2 | PaymentSheet with the three test cards |
| M5 D10 | 60 fps on the product page and checkout |
| W4b DEVICES | Passkey through Credential Manager (expected to fail until W4-4 is fixed) |
| W4b DEVICES | Sign in with Google through the system browser (PKCE), redirect `dev.spatialstarter.app:/oauthredirect` |
| W4b DEVICES | Bearer token in the Keystore survives a restart |
| W9 | Sandbox purchase, restore, expiry and refund (4.8) |

### 4.4 iOS simulator

Boot and drive it with Argent (4.9). Build with `pnpm ios`.

| Source | Check |
| --- | --- |
| M7 DEVICES | `pnpm dev:stack` with a development build: the simulator loads from Metro and reaches Medusa on :9000 |
| M1 DEVICES | After the seeds, the shop and a product page show the 50 products with photographs |
| W1 DEVICES, REVIEW | Compact phone visual check of the storefront; Uniwind `grow-N` and `min-h-*` render |
| W2 DEVICES | Compact: NativeTabs with five triggers, header actions, menu button opens the native drawer |
| W2 DEVICES | iPad: right rail, menu in the header; split-screen; state survives rotate and resize |
| W2 DEVICES | iOS 27.1 simulator with a foldable profile: fold and camera band avoidance (`reservedRegions`), iPhone Duo hardware column; rail at 20 and 40 pt |
| W2 DEVICES | Left drawer opens from the left, never covers or moves the rail |
| W2 DEVICES | VoiceOver: rail items, selected trait, badges, menu, drawer escape gesture; Dynamic Type; RTL |
| W3 DEVICES (W3b) | SwiftUI `Toggle`, segmented `Picker`, `Slider` in `SWIFTUI_COLORS.tint`, light and dark |
| W3 DEVICES (W3b) | Dialog presents an `Alert`; destructive on iPhone a `ConfirmationDialog`; with a body, the sheet. Taps reach Buttons inside the SwiftUI sheet. `onClose` fires once per dismissal |
| W3 DEVICES (W3b) | Progress, ring gauge and loaders; YearGrid decade and year menus; rail and drawer selection in the ATELIER tint |
| W3 DEVICES (W3b, follow-ups) | Controls inside `Panel`, `Card`, ink `SolidPanel`, the night `BottomSheet` and `DropZone` draw dark in light mode; controls outside a `NightScope` follow the system |
| W3 DEVICES | DataTable select column: switch fits and lines up; VoiceOver reads "Select all rows, Mixed" and "Select <first cell>" |
| W3 DEVICES | VoiceOver names, values and traits on every replaced control; Dynamic Type at the largest sizes; light and dark follow the system |
| W4b DEVICES | Email sign-up, verification link to `/account?verified=1`; sign-in, wrong password, unconfirmed address; passkey button hidden when `EXPO_PUBLIC_PASSKEY_RP_ID` is empty; guest bag merge and sign-out; merge offline then once on next start; email keyboard and autofill; VoiceOver on fields and messages; provider marks light and dark |
| W5 DEVICES | Shop hero, B1 bento, rail, delivery CTA; reorder in `admin-vite` and refresh; empty state and "The shop did not load"; product page and unknown handle; turntable at true size, model swap shows the new file; build without Viro shows the panel; VoiceOver reads bento in phone order |
| M5 DEVICES | D1 add to bag, badge, relaunch keeps the bag (SecureStore); D2 sign-in merge and sign-out; D3 PaymentSheet (S2 allows a simulator); D4 white-glove window; D7 orders, track, returns; D8 wishlist across devices; D9 VoiceOver on option rows, slot grid, quantity stepper, 200% text |
| M6 D2 | Change fabric: price and stock update; the configurator shows the same fabric and retextures with no model reload |
| W7 DEVICES | "Choose materials in 3D" and "View in your room"; configurator through react-native-webgpu, or the Viro fallback with "no material preview"; Spaces signed out and signed in; new room `13' 6"` by `11' 10"`, three pieces, drag, turn, materials, save, reload identical; second room on Free shows Studio+; 15° turn shows the Studio+ link; "Add this room to bag"; Showroom list and room; VoiceOver on the plan; 200% text |
| W7 P2 | Floor plan drag with 20 and 60 pieces (React Profiler, RN perf monitor) |
| W8 DEVICES | Inbox and thread screens; VoiceOver on list (unread announced), messages, quote total, call controls; 200% text; reduced motion |

### 4.5 Android emulator

Boot with Argent or `emulator -avd <name>`. Build with `pnpm android`. Use one emulator below Android 12 and one on 12 or later for the W3a rows.

| Source | Check |
| --- | --- |
| M7 DEVICES | `pnpm dev:stack`: the emulator loads from Metro and reaches Medusa on :9000 (see 1.3 on `10.0.2.2` and `adb reverse`) |
| M1 DEVICES | 50 products with photographs |
| W2 DEVICES | Compact NativeTabs; foldable folded and open (right rail, menu at the rail's foot, 20 and 40 dp, no tab bar); tablet and split-screen; state survives fold, rotate, resize |
| W2 DEVICES | Deep links into tabs and pushed screens with `adb shell am start -d <url>`; Android back, including the labs-off launch |
| W2 DEVICES | Android 14+: predictive back with the drawer open; drawer unmounts after close (`onDrawerHidden`) |
| W2 DEVICES | TalkBack: rail items, badges, menu, drawer rows; Dynamic Type (font scale); RTL |
| W3 DEVICES (W3a) | Material 3 Switch, Checkbox, SegmentedControl, Slider; 12+ wallpaper palette; below 12 `MATERIAL_ROLES`; light and dark in every `MaterialHost`; Switch check icon; `AlertDialog` with `closeOnEscape` and `closeOnBackdrop`; ConfirmDestructive in dialog and sheet; bottom sheet handle and stops; Menu anchor near the bottom edge; progress and loaders; YearGrid; ripple; TalkBack on every control; 48 dp targets; 200% font scale |
| W3 DEVICES (follow-ups) | Game and Hybrid controls inside `Panel` in light mode, below 12 and 12+; DataTable Material checkbox; TalkBack "Select all rows, partially checked" |
| W4b DEVICES | Email flows; Apple button hidden on Android; guest bag merge; merge offline; keyboard and autofill; TalkBack; marks light and dark |
| W5 DEVICES | Same as 4.4 W5 rows, with TalkBack |
| M5 DEVICES | D1, D2, D4, D7, D8, D9 (TalkBack) |
| M6 D2 | Fabric change and configurator retexture |
| W7 DEVICES | Same as 4.4 W7 rows, with TalkBack |
| W8 DEVICES | Inbox and thread; foldable folded and open; tablet; TalkBack |

### 4.6 Meta Quest

Build with `pnpm android:quest` (`questDebug`). Use the `metavr` MCP tools (`metavr_device`, `device_screenshot`, `perf_trace_capture`, `perf_trace_analyze`) for screenshots and traces.

| Source | Check |
| --- | --- |
| W7 DEVICES | Showroom "In 3D" on Quest 3 and Quest 2: pieces stand on the floor at true size on an arc in front; nothing moves; exit returns to the 2D screen |
| W7 P4, DEVICES | Immersive Showroom with a 6-piece room: `metavr` perf trace on Quest 2; 60 fps |
| M6 DEVICES | Configurator retexture without reload on Quest (and PICO, `pnpm android:pico` with `PICO_APP_ID`) |

### 4.7 Web browser

Not one of the four device groups, but most rows above have a web twin and several are web only. Use Chrome, Safari and Firefox at 320 and 1440 px, light and dark. Argent drives Chromium through CDP; Playwright works too.

| Source | Check |
| --- | --- |
| W2 DEVICES | Web rail spacing in CSS px (`pt-5`, `pt-10`, 20 px above the safe bottom); desktop pin from `xl`; drawer at 320, 768, 1440; keyboard reaches every tab, rail item, action and drawer row; focus wraps and returns to the opener |
| W3 DEVICES (W3c) | VoiceOver or NVDA on Dialog, Select, progress and drawer; Firefox and Safari; the customizable select picker on screen; screen reader on the DataTable selection column |
| W4b DEVICES | Email sign-up and verification; sign-in errors; forgot and reset password (used link shows the expired message); passkey enrolment and sign-in in Chrome and Safari; Apple and Google by redirect to `/account`; keyboard focus on the first invalid field |
| W5 DEVICES | Shop at desktop and 390 px; bento reorder; model on the product page (Viro Web Renderer) |
| M5 D11, S1, S3 | Payment Element, guest and signed in, with the test cards; LCP, INP and CLS on the product page; revalidation end to end |
| M6 D1 | Product page fabric change updates price and stock; the configurator shows the same fabric and retextures with no second GLB request in the network panel |
| M6 D5, D6 | `pnpm --filter admin-vite dev`: a mapping row lists option values as `Option: value (optval_…)`, a pre-M6 row offers "Use optval_…"; "Model scale check" names Medusa and flags a 5% off model |
| M7 DEVICES, M3 | Medusa Admin, Settings, Payload, Nightly check on a narrow window and with a screen reader |
| W7 B1 to B9 | `/spaces` signed out and in; `/spaces/new` full flow and reload; keyboard only; second room on Free; "Add this room to bag" then `/bag`; `/products/<handle>/configure` on WebGPU and with `--disable-features=WebGPU` (screenshot diff per material); `/showroom` and `/showroom/<slug>`; axe scan with no serious or critical findings; 320 and 1440, light and dark |
| W7 DEVICES | Configurator on Safari or Firefox (WebGL2); designer account sees a shared room in `admin-vite` only while shared; touch-action on a phone browser (first drag may scroll) |
| W8 DEVICES | Inbox and thread in Chrome and Safari at 320 and 1440, light and dark; web side of the call; keyboard only |

### 4.8 W9 sandbox checks (from the master prompt)

Needs the RevenueCat keys, store products and an offering (deploy checklist section 6), and a sandbox tester on each store.

| Check | iOS | Android |
| --- | --- | --- |
| Sandbox purchase grants Studio+ (second room allowed, 15° turn) | NOT VERIFIED | NOT VERIFIED |
| Restore on a fresh install restores access | NOT VERIFIED | NOT VERIFIED |
| Expiry removes access (server check through `holdsEntitlement`, W7 D2) | NOT VERIFIED | NOT VERIFIED |
| Refund removes access | NOT VERIFIED | NOT VERIFIED |

Add the rows from `docs/evidence/W9/DEVICES.md` once W9 merges.

### 4.9 Tooling

**Argent MCP.** The `mcp__argent__*` tools drive iOS simulators, Android emulators, physical phones and Chromium. Load the matching skill first: `argent-ios-simulator-setup`, `argent-android-emulator-setup`, `argent-ios-device-setup`, `argent-device-interact`, `argent-react-native-app-workflow`, and `argent-create-e2e` before the first launch if a saved e2e test is wanted (recording is not retroactive). The loop is `list-devices`, `boot-device`, `launch-app` (bundle id `dev.spatialstarter.app` on both platforms, `apps/mobile/app.config.ts`), then `gesture-tap`, `keyboard`, `run-sequence`, `await-ui-element` and `screenshot`. Take tap coordinates from the element tree the tools return. When a session ends, call `stop-all-simulator-servers` with the devices you used, never unscoped. If Argent is missing, `npx @swmansion/argent@latest init -y` installs it.

**Development builds.** `pnpm ios`, `pnpm android`, `pnpm android:quest`, `pnpm android:pico` run `expo run:*` after `scripts/assert-viro-fork.mjs`. `pnpm dev:mobile` serves Metro to a build already installed. Run one copy of the app per device; close test builds before installing another.

**Compile-only native builds.** Take the shared lock so parallel sessions do not build at once, and keep Gradle's cache on the external volume. From M5 B1:

```bash
lockf -k /Volumes/QNX/tmp/native-build.lock bash -c '
  cd apps/mobile && npx expo prebuild --clean --no-install &&
  cd ios && pod install &&
  xcodebuild -workspace SpatialStarter.xcworkspace -scheme SpatialStarter -configuration Debug \
    -sdk iphonesimulator -destination "generic/platform=iOS Simulator" ARCHS=arm64 ONLY_ACTIVE_ARCH=YES build &&
  cd ../android &&
  GRADLE_USER_HOME=/Volumes/QNX/cache/gradle-uss ./gradlew assembleMobileDebug -PreactNativeArchitectures=arm64-v8a'
```

W7 N2 names `./gradlew :app:assembleDebug` instead of `assembleMobileDebug`; the app has `mobile`, `quest` and `pico` flavors (`apps/mobile/app.config.ts`), so the phone build is `assembleMobileDebug`, as W4 and M5 ran it. The W8 modules (`@fishjam-cloud/react-native-webrtc`, `expo-notifications`) link on the first prebuild; no native build with them has run (W8/DEVICES.md).

**Per-lane gate scripts.** `/Volumes/QNX/work/atelier-<lane>-gates.sh` run each lane's gates the way its evidence describes. They are a reference for exact commands, not a requirement.

**Disk and caches.** Keep at least 10 GB free. Clear npm, pnpm, Xcode DerivedData, CoreSimulator and Gradle caches after the build-heavy part of the pass.

## 5. Owner actions that block testing

Nothing here can be done by the tester. Ask the owner, and record when each is done.

| # | Action | Blocks | Source |
| --- | --- | --- | --- |
| A1 | Stripe test mode: `STRIPE_API_KEY` (`sk_test_` or `rk_test_`) in `apps/medusa/.env` and the Medusa deployment, then `pnpm --filter medusa seed` once (adds `pp_stripe_stripe`, moves the US tax region to `tp_stripe-tax_stripe`) | M0-2, M4-2, M4-4, M5 S1, S2, D3 to D6, D11, W6 and M5 done-when, W8 27 | P3-0 O1, M4 O1, M5 DECISIONS 19 |
| A2 | Stripe publishable keys for the clients: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`; for Payload's customer sync `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOKS_SIGNING_SECRET` | Same as A1, and #63's customer sync | release/TEST-MODE.md |
| A3 | Stripe Tax registrations for each state ATELIER collects in | M4-2 | M4 O1 |
| A4 | Register `{MEDUSA_BACKEND_URL}/hooks/payment/stripe_stripe` in Stripe and set `STRIPE_WEBHOOK_SECRET` after the first deploy | M4-3, NOREDIS E1, M7 D2 on staging | P3-0 O2 |
| A5 | Neon: create Medusa's database in the same Neon project as Payload's; set `DATABASE_URL` (pooler), `DATABASE_URL_UNPOOLED` (direct host, the same URL without `-pooler`), `JWT_SECRET`, `COOKIE_SECRET` and the three CORS origins on the Medusa deployment. Production refuses to start on a pooler URL without `DATABASE_URL_UNPOOLED` | NOREDIS E2, E3, E4; M7 M4, M5; Prompt 3 section 8 end-to-end runs on throwaway Neon branches | P3-0 O3, NOREDIS R1 |
| A6 | Size Neon compute for the connection counts in [medusa-postgres.md](../../docs/runbooks/medusa-postgres.md) before more than three Medusa processes share one direct host | NOREDIS E4 at scale | NOREDIS R3 |
| A7 | `NEON_PREVIEW_PARENT` for `neon-preview.yml` (not `main` or `production`) | Per-PR Neon branches | W4/REVIEW.md row 3 |
| A8 | Payload service-account key: Payload admin, Settings, Service accounts, Enable API key; put it in `PAYLOAD_API_KEY` for Medusa | M1 sync on a running stack, M3, M6 scale check, M7 reconcile | M1, BACKEND.md |
| A9 | Revalidate secret: one `REVALIDATE_SECRET` (32 characters or more in production) and `STOREFRONT_REVALIDATE_URL` on Medusa, Payload and web | M5 S3 | M5 HANDOFF S3, REVIEW S6 |
| A10 | Fishjam: a sandbox app's `FISHJAM_ID` and `FISHJAM_MANAGEMENT_TOKEN` | W8 19 to 22 against the real service, W8 28, W8 done-when | W8 HANDOFF setup |
| A11 | Medusa admin key for quotes: a dedicated Medusa user, its secret key in `MEDUSA_ADMIN_API_KEY`, plus `MEDUSA_QUOTE_REGION_ID` and `MEDUSA_QUOTE_SALES_CHANNEL_ID` | W8 15 to 18, 27, the "quote becomes an order" half of W8's done-when | W8 REVIEW L8 |
| A12 | EAS project id (`extra.eas.projectId` in `app.config.ts` or `EXPO_PUBLIC_EAS_PROJECT_ID`) and `EXPO_ACCESS_TOKEN` | W8 29 (push); EAS builds | W8 REVIEW, known limits |
| A13 | RevenueCat: the iOS, Android and web public keys, `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_HEADER`, `REVENUECAT_PROJECT_ID`; store products, the offering, sandbox testers; `REVENUECAT_ALLOW_SANDBOX` for test builds | W9 done-when (4.8) | release/DEPLOY-CHECKLIST.md 2.3 and 6 |
| A14 | The camera purpose string now covers AR placement, measuring, consultations, and Camera Lab. The generated iOS Info.plist contains the updated wording. A real camera permission prompt still needs to be exercised on an iPhone. | Physical W7 N3 and App Store device evidence | W7 HANDOFF N3 |
| A15 | Nassau delivery coverage: ZIP prefixes 110, 111, 114, 115 and 116 also cover Nassau County ZIPs (for example 11001, 115xx). If the crew serves the five boroughs only, the zone row needs five-digit lists | White-glove slot tests with Nassau addresses (M5 D4, T1); what "in zone" means for any delivery test | M4 F8 |
| A16 | Real white-glove, parcel and return prices in Medusa Admin | Checkout totals that match a real order | M4 O3 |
| A17 | Bunny storage zone (`BUNNY_*`) | W5 model upload and swap, W7 configurator, AR and Showroom with real GLBs | W4, W5, W7 DEVICES setup |
| A18 | Apple and Google client ids, Resend key and sender, the passkey domain serving `apple-app-site-association` and `assetlinks.json` | W4-3, W4b provider rows, W4 done-when | W4/DEVICES.md |
| A19 | Apple Pay and Google Pay registration (`STRIPE_APPLE_MERCHANT_ID`) | M5 F8 when it is built | M5 F8 |
| A20 | Meta Quest app id and `PICO_APP_ID` | Store-signed headset builds; debug builds run without them | DEPLOYMENT.md |
| A21 | Delete any Redis add-on or `REDIS_URL` provisioned for Medusa | Nothing; cost only | NOREDIS R2 |

## 6. Open follow-ups a tester will run into

These are recorded as not done. A test that hits one is not a new bug; note the follow-up id in the result.

| Id | Follow-up | What a tester sees |
| --- | --- | --- |
| M5 F13 | Fold `@acme/commerce/storefront` into #63's `CommerceProvider` | Two Medusa adapters; the guest status read in 2.2 |
| M5 F4 | Guest order lookup and guest returns | The same device now restores the reduced guest receipt after reload. Looking up guest orders from a different device and requesting guest returns are still not implemented; full order routes remain signed-in only. |
| M5 F5 | Order detail route `/orders/[id]` | Implemented locally on web and mobile. The signed-in order list opens a private detail view with items, total, delivery, and returns; native screen and Medusa ownership tests passed. |
| M5 F6 | Catalog listings with search, filters and sort on Medusa | Implemented and verified in the local Chromium storefront and against Medusa. |
| M5 F7 | Revalidation on inventory changes | Cached web pages show stale stock until the browser read |
| M5 F8 | Apple Pay and Google Pay in PaymentSheet | Not offered |
| M5 F10, M4 F7 | Per-IP rate limits at the edge for `/api/revalidate`, cart updates and slot holds | No 429s from these routes |
| M5 F11 | Focus management and roving focus in checkout radio groups | Screen-reader and keyboard rows in checkout may fail on focus |
| M5 F12 | `/bag` and `/products/[slug]` back toward W5 sizes | Bundle budgets were re-baselined |
| M5 F2, F3 | Add-to-bag motion; saved addresses | Not present |
| M4 F2 | `DELETE /store/carts/:id/delivery-slot` | Switching to parcel frees the slot only after the 30-minute hold |
| M4 F1 | Stripe Tax transactions on order placement and refunds | Stripe tax reports will not match |
| M4 F6 | Webhook signature check in a route middleware | A forged webhook is queued, then refused in the subscriber, not refused with 400 |
| M4 F9 | Reaper for a booking confirmed with no order id | A slot can stay booked if a process dies between confirmation and compensation |
| M1 F5 | Crash between the published and draft writes over a pending draft | The editor's draft can go inactive; it stays in version history |
| M1 F4, M3 F2 | Caches in front of Payload and Medusa reads | Every product read calls Payload; every panel open calls Medusa |
| M3 F1, F3 | Sync run history; per-location stock | Only the last sync is kept; stock is the web channel's sum |
| NOREDIS F2 | Staff token revocation | A staff JWT works until it expires (8 hours) |
| NOREDIS F4 | Redrive command for `medusa-events-failed` | Dead-lettered events need SQL or `boss.redrive` by hand |
| NOREDIS F6 | Two instances booting together collide registering a new payment provider | Start one instance first (runbook) |
| NOREDIS F1, F3 | Medusa caching flag; pg-boss LISTEN wakeups | Event latency up to the polling interval |
| W7 D4 | AR does not retexture by fabric | M6 D3 fails as built; the fabric shows as text |
| W7 open | Focus after removing or adding a piece; arrow keys in the configurator's material radio group; `ModelStage` links move to the buy box | Keyboard and screen-reader rows on those spots may fail |
| W7 REVIEW | `touch-action` read at touchstart | The first drag on a phone browser may scroll the page |
| W8 known limits | Same-millisecond replay is fixed locally. Web prerenders a non-user id 0 shell for `/inbox/[id]` and `/consultations/[id]/call`; the server checks ownership for real ids. `maxDuration = 300` may not be honoured by the host. | Hosted call/stream duration still needs a hosted test. |
| W4 | `migrate:down` of the initial migration fails; Android passkey origin | W4-4, W4-5 |
| W3 | "Close" and "Drag handle" are English literals | i18n checks will flag them |
| M6 | `expo export --platform web` fails in `skia-wasm` | CI8 |
| M6 D2 | With several options per product, the first variant carrying the material wins | Multi-option products may pick an unexpected variant for a room line |

## Nov. 30 local follow-through

The older tables above are historical. The ATELIER branch was exercised locally with Node 24.22.3, pnpm 12.22.0, and isolated Postgres 18 test databases, without Redis. No production systems, credentials, or paid builds were used.

- Chromium: loaded the seeded catalog, searched for Arc Modular Sofa, used category and sorting controls, opened the product, added it to the bag, and completed a guest checkout and confirmation with Medusa's test provider. The order is synthetic and no payment was charged. The local Mac preview is `http://127.0.0.1:3300/shop` while its development services are running.
- The guest receipt uses the completed cart to fetch a reduced confirmation. The same device retains only the opaque order/cart identifiers across reload; full order reads, tracking, and returns remain account-owner-only. This is not the deferred order lookup by email and order number or guest returns.
- Studio+ access and expiry, room count and finish limits, and standard and high-resolution export were exercised against local Postgres. Catalog fallback and inventory behavior were also tested against Medusa rather than inferred from fixture screenshots.
- The Postgres-only Medusa infrastructure suite passed 17/17. Real provider and device gates are separate: Stripe test-mode cards/wallets and RevenueCat sandbox purchase/restore, provider-backed calls/uploads/sign-in/email, and the physical AR and device flows in the individual handoffs are not signed off. Native render tests do not substitute for a built simulator or physical device run. The feature follow-ups in section 6 are not implicitly closed by this pass.
- W8 Inbox pagination and reconnect replay now preserve messages that share a timestamp. A real Postgres regression verified 55 messages with identical timestamps can be paged in both directions without skips. The iOS camera purpose string now explains AR placement and measuring in source; the native permission alert was not run.
- M5 F5: `315f33a3` adds the signed-in order detail screen to both web and mobile. Forty route bindings and all 29 navigation checks passed; the native account/commerce suite passed 10/10, including signed-out, owner, and unavailable cases. The newly added local web route returned 200. This is not the deferred guest lookup or guest return feature.
- Simulator prebuild: corrected the iOS target from 15.1 to 16.4 and verified the generated Podfile properties. The next Pod install exposed a separate RevenueCat SDK 12 incompatibility: it no longer ships CocoaPods dependencies. The matching CocoaPods-compatible 11.1.0 core/UI packages are pinned for the existing Expo Router stack. No simulator or paid-provider result is implied until the build, launch and sandbox tests actually complete.
- A fresh Postgres test database applied all 12 Payload migrations. All 12 were recorded as applied, and `migrate:create handoff_snapshot_check` reported no schema changes without creating a migration. The W9/Inbox/Showroom rollback and reapply checks passed separately.
- The Chromium guest confirmation was reloaded and showed the same receipt and total without including the guest email or charging a card. The checkout-status call uses Medusa's same-device cart proof; no full guest order lookup was added. The storefront HTTP suite passed 8/8 against isolated local Medusa and Payload. Its guest regression rehydrates a new checkout store and confirms it loads exactly the reduced receipt with no guest email.
- The complete Medusa HTTP run on a separate Postgres test cluster passed 149/150. The only failure was the pre-reload assertion that persisted checkout contained only the order ID. The corrected test checks the two opaque IDs and the reduced response after a fresh checkout store rehydrates. All 8 storefront tests then passed in a separate Medusa + Payload run. This is split evidence, not a single 150/150 run.
- The native debug app compiled locally with Xcode 27.1 for the iOS Simulator. An unsigned ViroKit framework prevented the simulator from launching until the app and embedded frameworks were explicitly ad-hoc signed locally. The first real launch caught unhosted SwiftUI rail and drawer views; both now use Expo's native Host, with the drawer over the content rather than outside a narrow parent's hit area. The corrected bundle opened and displayed the right-hand rail on an isolated iPhone Duo using iOS 27.1. Navigation unit tests passed 52/52 and native render tests passed 24/24. Debug warnings associated with the unsigned-account test setup (including push keychain access) are not a push test result.
