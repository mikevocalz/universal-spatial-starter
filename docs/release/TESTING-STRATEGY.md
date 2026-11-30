# Testing strategy

[Release index](README.md) · [Deploy checklist](DEPLOY-CHECKLIST.md) · [Test mode](TEST-MODE.md) · [Rebranding](REBRANDING.md)

This page lists the test layers that exist in the repo, how to run each one, and what each one needs. It is built from the test files and [ci.yml](../../.github/workflows/ci.yml). The device and visual checklist for a release is [docs/TESTING.md](../TESTING.md).

No layer talks to a real Stripe, RevenueCat, PostHog or Sentry account. Provider behaviour is covered by unit tests on the config readers and adapters, by fakes, and by local services. A green run says the code handles the provider's contract; it does not say a provider account is set up.

## Layers

| Layer | What it covers | Where | Run | CI job | Needs |
| --- | --- | --- | --- | --- | --- |
| Unit | Pure logic: env readers, key policies, sampling, scrubbing, event taxonomy, consent, entitlement state, plan ids | `src/**/*.test.ts` in each package | `pnpm --filter <package> test` | `ci`: `pnpm --filter web --filter './packages/**' test`, so every package with a `test` script, a new one included | Nothing |
| Type tests | Compile-time guarantees, for example that an event's props match the taxonomy | [capture.type-test.ts](../../packages/analytics/src/core/capture.type-test.ts), [safety.type-test.ts](../../packages/experimentation/src/safety.type-test.ts) | `pnpm turbo typecheck` | `ci` (`turbo build typecheck lint`) | Nothing |
| Postgres integration | Payload and Better Auth on a real database: sign-up and sessions, bearer tokens, JWKS, the Medusa customer link, bag merges, staff admin access, seeded content, webhook idempotency, misrouted events, reconcile | [integration.test.ts](../../packages/payload/src/__tests__/integration.test.ts), [content.integration.test.ts](../../packages/payload/src/__tests__/content.integration.test.ts) | `ATELIER_TEST_DATABASE_URL=postgresql://<user>:<password>@localhost:5432/starter_test pnpm --filter @acme/payload test` | `ci` (Postgres 18 service) | Local Postgres. The database name must end in `_test`; the test drops its `payload` schema. Skips when the variable is unset. |
| Medusa unit | Env rules, identity guards, the system payment guard, Payload queries, Stripe account holder and customer link | `apps/medusa/src/__tests__/*.unit.spec.ts` | `pnpm --filter medusa test` | `medusa` | Nothing |
| Medusa HTTP integration | Checkout, identity, the merchant walkthrough and Payload product sync against a booted Medusa | `apps/medusa/integration-tests/http/*.spec.ts` | `DB_HOST=localhost DB_PORT=5432 DB_USERNAME=<user> DB_PASSWORD=<password> pnpm --filter medusa test` | `medusa` | Postgres. The Payload sync suite starts a real Payload on `PAYLOAD_SYNC_TEST_DATABASE` (default `payload_sync_test`, must end in `_test`). Without `DB_HOST` only unit specs run ([test.mjs](../../apps/medusa/scripts/test.mjs)). |
| Medusa Postgres infrastructure | Event bus, workflow engine, locking and caching on Postgres with no Redis: two servers and a worker, killed and restarted ([ADR 0013](../adr/0013-medusa-on-postgres-only.md)) | `apps/medusa/integration-tests/infra/*.spec.ts` | `DB_HOST=localhost ... pnpm --filter medusa test:infra` | `medusa` | Postgres |
| Medusa boot smoke | `db:migrate`, the seed run twice (idempotency), then `/health`, `/app` and `/store/regions` | `medusa` job steps | see the job | `medusa` | Postgres (no Redis since #73) |
| Contract | One suite, `runCommerceContract`, run against the in-memory demo store and a fake Medusa SDK, so both adapters behave the same | `packages/commerce/src/__tests__/contract.ts`, `memory.test.ts`, `medusa.test.ts`, `fake-medusa.ts` | `pnpm --filter @acme/commerce test` | `ci` | Nothing |
| Live local Medusa | The commerce adapter against a running, seeded `apps/medusa` | `packages/commerce/src/__tests__/medusa.live.test.ts` | `ATELIER_MEDUSA_TEST_URL=http://localhost:9000 ATELIER_MEDUSA_TEST_ADMIN_EMAIL=... ATELIER_MEDUSA_TEST_ADMIN_PASSWORD=... node --test packages/commerce/src/__tests__/medusa.live.test.ts` | `medusa` | A local Medusa after `pnpm --filter medusa seed`, and an admin from `medusa user -e ... -p ...`. Local hosts only; it creates products and orders. |
| Native bundles (Metro) | `expo export` for iOS and Android, Hermes and JS sizes, and the PICO platform graph | `bundle-size-native` job | `npx expo export --platform ios --source-maps --output-dir <dir>` in `apps/mobile` (and `android`, and `--no-bytecode` for JS) | `bundle-size-native` | Nothing. Native builds on devices are manual. |
| Web build (Next) | `next build`, then route sizes from [web-sizes.mjs](../perf/scripts/web-sizes.mjs) | `bundle-size` job | `pnpm --filter web build` | `bundle-size`, and `ci` via turbo | Nothing |
| Budgets | Bundle sizes against [budgets.json](../perf/budgets.json) | [check-budgets.py](../perf/scripts/check-budgets.py) | `python3 -I docs/perf/scripts/check-budgets.py docs/perf/budgets.json` | `bundle-size` | The build outputs above |
| Static checks | Android prebuild for spatial, TypeGPU toolchain, routes, Rive assets, Nitro pods | [tooling/](../../tooling/) `verify-*.mjs` | `pnpm spatial:verify-android`, `pnpm spatial:verify-typegpu`, `pnpm verify:routes`, `pnpm verify:rive`, `pnpm verify:nitro-pods` | `ci` | Nothing |
| Swift | The native navigation module | `apps/mobile/modules/native-navigation` | `swift test --package-path apps/mobile/modules/native-navigation` | `swift-native-navigation` (Ubuntu, Swift toolchain, no Xcode) | A Swift toolchain |
| Playwright, theme | Scheme scoping in headless Chromium | [scheme-scope.test.ts](../../packages/theme/scheme-scope.test.ts) | `pnpm --filter @acme/theme test` | `ci` (installs Chromium first) | `pnpm exec playwright install chromium` |
| Playwright, Storybook | Stories in Vitest browser mode with `@vitest/browser-playwright` | [vitest.config.ts](../../apps/storybook/vitest.config.ts) | `pnpm --filter storybook test` | none | Chromium |
| Playwright, manual | Motion, Lighthouse and screenshots of the design directions | [verify-motion-browser.mjs](../../tooling/verify-motion-browser.mjs), [lighthouse-directions.mjs](../../tooling/lighthouse-directions.mjs), [shoot-directions.mjs](../../tooling/shoot-directions.mjs) | `node tooling/<script>.mjs` | none | A running web build, Chromium |
| Devices and stores | Sandbox purchases, restore, crash reporting, analytics consent, XR | [docs/TESTING.md](../TESTING.md), [TEST-MODE.md](TEST-MODE.md) | by hand | none | Real devices, sandbox testers, provider test projects |

## What covers each provider

| Provider | Unit tests | Integration | Needs a person |
| --- | --- | --- | --- |
| Sentry | `packages/observability/src/*.test.ts`: app-env, hub, sampling, scrub; [hooks.test.ts](../../packages/payload/src/__tests__/hooks.test.ts): webhook failures reach the hub scrubbed, and nothing is sent while Sentry is unconfigured | none | A deliberate crash in a dev build, then source maps and symbols checked in sentry.io |
| PostHog | `packages/analytics/src/**/*.test.ts` and `scripts/scripts.test.ts`: config, consent, sanitize, server events, the bus; `packages/experimentation/src/experiments.test.ts`; every event the client entitlements store emits, and every server event the RevenueCat webhook builds, checked against the registry ([analytics-events.test.ts](../../packages/entitlements/src/analytics-events.test.ts), [entitlements.test.ts](../../packages/payload/src/__tests__/entitlements.test.ts)) | none | Events arriving in a dev project, consent off and on |
| RevenueCat | `packages/billing/src/*.test.ts`: key policy, normalize, adapter selection; `packages/entitlements/src/*.test.ts`; `packages/payload/src/__tests__/entitlements.test.ts`: state, event mapping, auth header, env | The webhook route, idempotency and reconcile in the Payload integration test, with RevenueCat's API faked | Sandbox purchases on iOS, Android and web |
| Stripe, payments | `apps/medusa` unit specs; the commerce contract | Medusa HTTP checkout on the system provider; live local Medusa | A test card through Medusa with `stripe listen` |
| Stripe, customers | `packages/payload/src/__tests__/stripe.test.ts` | Payload integration: misrouted Stripe events are recorded as skipped | `stripe listen` to the Payload endpoint |

## Gaps

These are true of the code today. Fix them in CI rather than by hand where possible.

1. **The apps' own tests are thin.** The `ci` test step covers `web` and every package under `packages/`; `apps/mobile`, `apps/admin-vite` and `apps/storybook` are outside its filter. `apps/web`, `apps/mobile` and `apps/admin-vite` have a `test` script but no test files yet, so the filter loses nothing today. Turbo runs `build typecheck lint`, not `test`.
2. **No real Stripe in any test.** Medusa's HTTP suite uses the system provider. Stripe events reach Medusa only in a manual `stripe listen` run ([TEST-MODE.md](TEST-MODE.md#stripe)).
3. **No end-to-end purchase.** Store sandboxes need signed builds and tester accounts, so purchase and restore are manual.
4. **Storybook browser tests are local only.**
5. **The storefront does not use `@acme/commerce` yet.** Its adapters are tested against a fake and a live local Medusa, but no app screen calls them, so no test covers a cart or checkout in the apps ([deploy checklist 2.6](DEPLOY-CHECKLIST.md#26-storefront-commerce-clients-acmecommerce)).
6. **Payload integration skips without Postgres.** Locally it runs only with `ATELIER_TEST_DATABASE_URL` set; CI always sets it.

## Before a release

- [ ] All CI jobs green.
- [ ] The pre-deploy unit command from the [deploy checklist](DEPLOY-CHECKLIST.md#1-pre-deploy) passes.
- [ ] Payload integration passes against a local `_test` database with every migration, `20261129_230636_commerce_stripe` and `20261129_231639_entitlements_sync` included.
- [ ] One Stripe test payment through Medusa and one `customer.created` through Payload, both with `stripe listen` ([TEST-MODE.md](TEST-MODE.md#stripe)).
- [ ] One sandbox purchase and one restore on each store and on web ([TEST-MODE.md](TEST-MODE.md#revenuecat)).
- [ ] A test error from a staging build appears in Sentry with a readable stack.
- [ ] The device checklist in [docs/TESTING.md](../TESTING.md).
