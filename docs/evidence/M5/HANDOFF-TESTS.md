# M5 test handoff

Owner override, 2026-11-29: no test or device work in this PR beyond what had already run; typecheck, lint, the web build and the Expo exports stay green so the code compiles. Everything below is **NOT VERIFIED on the final head** and is handed to whoever runs the test pass. The "Last seen" column says what had run before the override, on an earlier tree; it is history, not a verdict.

Run from the clone root after `source /Volumes/QNX/work/atelier-w3-env.sh` (or your own Node 24 and pnpm 12.22). Postgres 18 is assumed on `localhost:54329`, user `atelier`, no password, and no Redis anywhere.

## Suites

| # | Item | Command | Last seen |
| --- | --- | --- | --- |
| T1 | NOT VERIFIED. Storefront integration suite against real Medusa and Payload: product page with Payload content present, absent and Payload down; guest purchase; promo; out-of-stock variant; declined payment then a good one; full white-glove slot; signed-in purchase with the guest bag merged, orders, tracking number, a return, an exchange; 401/404 for a guest or another customer on order, status and return routes | `cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier PAYLOAD_SYNC_TEST_DATABASE=atelier_m5_sync_test TEST_TYPE=integration:http node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --forceExit integration-tests/http/storefront.spec.ts` | 7/7 on `a1a4daf` (with identity.spec, 33/33), before the merge of main |
| T2 | NOT VERIFIED. Medusa's whole suite (M0 to M5 specs and unit specs) | `cd apps/medusa && DB_HOST=localhost DB_PORT=54329 DB_USERNAME=atelier PAYLOAD_SYNC_TEST_DATABASE=atelier_m5_sync_test pnpm test` | Not run in M5 |
| T3 | NOT VERIFIED. Payload DB tests: the M5 migration's up, down and up again (bags back with columns, keys and index; wishlists gone and back), wishlist endpoints (toggle, 401, 400, 413, six concurrent toggles, REST access matrix) | `cd packages/payload && ATELIER_TEST_DATABASE_URL=postgresql://atelier@localhost:54329/atelier_m5_payload_test node --test --test-concurrency=1 src/__tests__/integration.test.ts src/__tests__/content.integration.test.ts src/__tests__/wishlists.integration.test.ts` | 54/54 before the merge of main |
| T4 | NOT VERIFIED. Payload unit tests (wishlist rules, revalidation tags and request) | `pnpm --filter @acme/payload test` | 188/188 before the merge |
| T5 | NOT VERIFIED. `packages/commerce` unit tests (fields sent, no money field in any body, bag persistence, refusals) | `pnpm --filter @acme/commerce test` | 8/8 before the review fixes |
| T6 | NOT VERIFIED. `packages/app` Node tests, then the native render tests (jest-expo and Testing Library) | `pnpm --filter @acme/app test` | Node tests: `navigation/shell-model.test.ts` expectations updated for the live M5 drawer entries (9/9 when run on its own). Native: 19/19 before the merges |
| T7 | NOT VERIFIED. Web render tests: the commerce screens' stories with play functions, in Storybook's browser project | `pnpm --filter storybook test` | 329/329 (17 of them M5) |
| T8 | NOT VERIFIED. Web unit tests for `/api/revalidate` (secret, tags, handle rule) | `pnpm --filter web test` | 3/3 before the review fixes |
| T9 | NOT VERIFIED. Medusa unit spec for the revalidate sender (https and secret length in production, `redirect: 'error'`) | `cd apps/medusa && TEST_TYPE=unit node --experimental-vm-modules node_modules/jest/bin/jest.js src/__tests__/storefront-cache.unit.spec.ts` | Passed with T1 |
| T10 | NOT VERIFIED. CI on the PR's final head: the `ci` and `medusa` jobs run the suites above | `gh pr checks 75` | Not chased (owner override) |

## Introduced by merging main (#63, #73) after the suites last ran

| # | Item | Command or check |
| --- | --- | --- |
| M1 | NOT VERIFIED. The M5 Payload migration, renamed `20261130_020000_m5_wishlists_drop_bags`, now runs after main's `commerce_stripe`, `entitlements_sync` and `webhook_events_transfer_server_event`; its `.json` snapshot was generated before those, so `migrate:create` may propose their tables again. Re-run T3, then `pnpm --filter @acme/payload migrate:create check` on a migrated test database and confirm it reports no changes | T3, then `migrate:create` |
| M2 | NOT VERIFIED. `packages/commerce` now holds main's provider (`src/`, `payment/`) and the M5 storefront client (`storefront/`); both test sets run under `node --test '**/*.test.ts'` | `pnpm --filter @acme/commerce test` |
| M3 | NOT VERIFIED. T1 under #73's Postgres-only infrastructure modules (event bus, workflow engine, locking) instead of the in-memory defaults the suite last ran on | T1 |

## Builds not run

| # | Item | Command |
| --- | --- | --- |
| B1 | NOT VERIFIED. Native compile-only builds with `@stripe/stripe-react-native` 0.81.0: prebuild, iOS simulator build, Android debug build | `lockf -k /Volumes/QNX/tmp/native-build.lock bash -c 'cd apps/mobile && npx expo prebuild --clean --no-install && cd ios && pod install && xcodebuild -workspace SpatialStarter.xcworkspace -scheme SpatialStarter -configuration Debug -sdk iphonesimulator -destination "generic/platform=iOS Simulator" ARCHS=arm64 ONLY_ACTIVE_ARCH=YES build && cd ../android && GRADLE_USER_HOME=/Volumes/QNX/cache/gradle-uss ./gradlew assembleMobileDebug -PreactNativeArchitectures=arm64-v8a'` |
| B2 | NOT VERIFIED. `npx expo install --check` in `apps/mobile` accepts 0.81.0 | `cd apps/mobile && npx expo install --check` |

## Scenarios needing keys or devices

| # | Item | How |
| --- | --- | --- |
| S1 | NOT VERIFIED. Real Stripe test mode on web: Payment Element, `4242 4242 4242 4242` guest and signed in; `4000 0000 0000 0002` declined; `4000 0025 0000 3155` returns through `/checkout/confirm-order?redirect_status=succeeded` | Set `STRIPE_API_KEY` (apps/medusa/.env) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, run `pnpm --filter medusa seed`, `pnpm dev`, buy at `/checkout` |
| S2 | NOT VERIFIED. PaymentSheet on iOS and Android with the same cards | `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` set; a dev build on a simulator and a phone |
| S3 | NOT VERIFIED. Revalidation end to end: edit a product in Medusa and in Payload, see `/products/<handle>` change without a deploy | Set `STOREFRONT_REVALIDATE_URL` and `REVALIDATE_SECRET` on Medusa, Payload and web; `pnpm build && pnpm start` in apps/web |
| S4 | NOT VERIFIED. Device checklist D1 to D11 (bag persistence, sign-in merge, white-glove, returns, wishlist across devices, VoiceOver and TalkBack, 60 fps, web vitals) | `DEVICES.md` |
