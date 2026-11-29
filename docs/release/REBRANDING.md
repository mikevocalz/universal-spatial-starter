# Rebranding

[Release index](README.md) · [Deploy checklist](DEPLOY-CHECKLIST.md) · [Testing strategy](TESTING-STRATEGY.md) · [Test mode](TEST-MODE.md)

The starter ships as **ATELIER**, a demo furniture store with a **Studio+** membership. This page lists where each piece of that identity lives, so you can replace it with your own. Rows tagged **#63** or **#64** are on `feat/commerce-stripe` or `feat/entitlements-sync`.

Do the rebrand before the first deploy if you can. Store product ids, bundle ids and Payload enum values are hard or impossible to change once they are live.

## Order

1. Name, copy and app identity.
2. Theme tokens and fonts.
3. Membership ids, in code and in every store and RevenueCat (one change, see below).
4. Seeds, then a fresh local database.
5. Analytics, experiments and Sentry release names.
6. Search for leftovers: `git grep -n -i atelier` and `git grep -n -i spatialstarter`. Many hits are comments and tests; update those too so they stay true.

## 1. Name and copy

| What | File |
| --- | --- |
| Header brand and its link label | [navigation.ts](../../packages/app/copy/navigation.ts) (`brand`, `brandLink`) |
| Account, sign-in and error copy | [account.ts](../../packages/app/copy/account.ts) |
| Membership copy, including store labels such as "ATELIER website" | [membership.ts](../../packages/app/copy/membership.ts) |
| Other screen copy | [content/copy.ts](../../packages/app/content/copy.ts) |
| Design lab heading | [directions/index-parts.tsx](../../packages/app/screens/labs/directions/index-parts.tsx) |
| Web page titles (`Spatial Starter`) | [apps/web/app/layout.tsx](../../apps/web/app/layout.tsx) |
| Auth email sender name and colours | [auth/templates.ts](../../packages/payload/src/auth/templates.ts) (`BRAND` and the hex colour constants, which copy the theme's colours by hand) |
| Passkey relying-party name, two-factor issuer, Better Auth app name | [auth/options.ts](../../packages/payload/src/auth/options.ts) (`rpName`, `issuer`, `appName`) |
| SEO title suffix `\| ATELIER` | [payload.config.ts](../../packages/payload/src/payload.config.ts) (`generateTitle`) |
| Spatial model rights label "Made for ATELIER" | [SpatialModels.ts](../../packages/payload/src/collections/SpatialModels.ts) |
| Medusa error copy | [identity-guards.ts](../../apps/medusa/src/api/identity-guards.ts) |
| Storybook title | [manager.ts](../../apps/storybook/.storybook/manager.ts) (`brandTitle`) |
| Legal links on the paywall | `MEMBERSHIP_LEGAL` in [membership/parts.tsx](../../packages/app/screens/membership/parts.tsx) (both `null` today) |

Changing `issuer` changes the label in authenticator apps for new enrolments only. `rpName` is a display name; the passkey relying-party id is the host of `BETTER_AUTH_URL` (`rpID` in the same file), so renaming does not break existing passkeys. Changing that host does.

## 2. App identity

All in [apps/mobile/app.config.ts](../../apps/mobile/app.config.ts):

| Field | Today |
| --- | --- |
| `name`, `slug` | `Spatial Starter`, `universal-spatial-starter` |
| `scheme` | `spatialstarter` (first, used for the app's own links) and `dev.spatialstarter.app` |
| `ios.bundleIdentifier`, `android.package` | `dev.spatialstarter.app` |

Also change:

- `AUTH_NATIVE_APP_ORIGIN` (default `spatialstarter://`) to the new scheme, in [.env.example](../../.env.example) and on the server.
- `APPLE_APP_BUNDLE_IDENTIFIER` and the Google and Apple client ids for the new bundle ([auth/env.ts](../../packages/payload/src/auth/env.ts)).
- The build profiles in [eas.json](../../apps/mobile/eas.json), if you link the app to your own Expo account.

The Sentry native release name is built from the bundle id, so it follows automatically ([runtime.native.ts](../../packages/observability/src/runtime.native.ts)).

## 3. Theme tokens and fonts

| What | File |
| --- | --- |
| Every colour: the `brand` palette, the `atelier` neutrals and sage, `semantic` roles | [packages/theme/tokens.ts](../../packages/theme/tokens.ts). No hex value lives outside this file. |
| Generated CSS | [build-css.mjs](../../packages/theme/build-css.mjs) writes `theme.css` and `theme-native.css`; rebuild after editing tokens |
| Native colour roles | [native-roles.ts](../../packages/theme/native-roles.ts) |
| Font files and families | [packages/assets/index.ts](../../packages/assets/index.ts), `fontFamilies` in [tokens.ts](../../packages/theme/tokens.ts), [apps/web/app/fonts.ts](../../apps/web/app/fonts.ts) (Archivo) |

Rename the `atelier` export only with a search across `packages/` and `apps/`; components import it by name. Check contrast after any colour change ([docs/TESTING.md](../TESTING.md)).

## 4. Membership: plan, entitlement, offering, package and store ids

These ids must match in code, in App Store Connect, in Play Console and in RevenueCat. Change them in one reviewed change, before any store product exists.

| Id | Value | Code |
| --- | --- | --- |
| Plan name | `Studio+` | [billing/src/plans.ts](../../packages/billing/src/plans.ts); `ATELIER STUDIO+` in [entitlements/plans.ts](../../packages/payload/src/entitlements/plans.ts) (#64) |
| Entitlement | `studio_plus` | both plan files; `ENTITLEMENT_IDS` (#64); `requireEntitlement(req, 'studio_plus')` in `RoomProjects.ts` (#64) |
| Offering | `studio_plus_default` | both plan files |
| Package | `$rc_annual` | [billing/src/plans.ts](../../packages/billing/src/plans.ts) |
| App Store product | `atelier_studio_plus_annual` | both plan files |
| Play subscription (base plan `annual`) | `atelier_studio_plus` | both plan files |
| Web Billing product | `atelier_studio_plus_annual` | [billing/src/plans.ts](../../packages/billing/src/plans.ts) |
| Paywall experiment | `studio_plus_paywall_presentation` | [experiments.ts](../../packages/experimentation/src/experiments.ts), [dashboard 10](../../packages/analytics/dashboards/10-experiment-performance.json) |

The entitlement id is also a Postgres enum value. Migration `20261129_231639_entitlements_sync` (#64) creates `enum_membership_plans_entitlement_id`, `enum_subscription_projections_entitlement_id` and `enum_entitlements_entitlement_id` with `studio_plus`, and seeds `membership-plans` from `PLAN_SEEDS`.

- Before that migration has run anywhere you keep: edit the ids, then regenerate the migration with `pnpm --filter @acme/payload migrate:create`.
- After it has run: add a new migration that adds the enum value and moves the rows. Do not edit a migration that has already run.

No price is stored in the repo. Prices are set in each store and shown from the offering. Store and RevenueCat steps: [docs/billing/revenuecat.md](../billing/revenuecat.md).

## 5. Seeds

| Seed | File | What to change |
| --- | --- | --- |
| Medusa store | [seed.ts](../../apps/medusa/src/scripts/seed.ts) (`STORE`, and the store name set later in the file) | Store name `ATELIER`; sales channels "ATELIER Web" and "ATELIER App"; publishable key titles "ATELIER Web storefront" and "ATELIER App"; "ATELIER Warehouse" and its delivery set; region (United States), currency (USD) and the warehouse address |
| Medusa catalog | [seed-catalog.ts](../../apps/medusa/src/scripts/seed-catalog.ts) | Builds the products from the asset pack's seed catalog |
| Payload content | [seed/content.ts](../../packages/payload/src/seed/content.ts) | Pages and products from `@acme/assets/seed/catalog` |
| First admin | [seed/staff.ts](../../packages/payload/src/seed/staff.ts), run by `seed:admin` | Nothing branded; the email is passed on the command line |
| Product data and models | `packages/assets/seed/` | Replace with your catalog |

The Medusa seed finds existing records by name or title, so renaming a channel, key or warehouse after a seed run creates a second one instead of renaming the first. Rename before the first seed, or rename in the Medusa admin and in `seed.ts` together. The publishable keys the seed prints are the values for `MEDUSA_PUBLISHABLE_KEY` and the public variants ([deploy checklist](DEPLOY-CHECKLIST.md#3-migrations-in-order)).

## 6. Analytics, experiments and Sentry

| What | File |
| --- | --- |
| Event taxonomy | [events.ts](../../packages/analytics/src/core/events.ts) |
| Browser storage keys `atelier-analytics-consent` and `atelier-analytics-identified` | [consent.ts](../../packages/analytics/src/core/consent.ts), [facade.ts](../../packages/analytics/src/core/facade.ts). Changing them resets consent for existing visitors, so they are asked again. |
| PostHog dashboards | [packages/analytics/dashboards/](../../packages/analytics/dashboards/) `01` to `10` |
| Experiments and feature flags | [experiments.ts](../../packages/experimentation/src/experiments.ts) (`EXPERIMENTS`, `FEATURE_FLAGS`) |
| Sentry web release prefix `atelier-web` | `WEB_APP` in [runtime.ts](../../packages/observability/src/runtime.ts) and `sentryRelease` in [next.config.ts](../../apps/web/next.config.ts); keep the two the same |
| Sentry native fallback name `atelier-mobile` | [runtime.native.ts](../../packages/observability/src/runtime.native.ts) |
| Sentry project names | [docs/observability/sentry.md](../observability/sentry.md); `SENTRY_PROJECT` is per environment, not in code |
| Labs flag variable `ATELIER_LABS` | [apps/web/lib/labs.ts](../../apps/web/lib/labs.ts) |

Test variables such as `ATELIER_TEST_DATABASE_URL` and `ATELIER_MEDUSA_TEST_URL` are read by tests and CI. Rename them in the tests, [ci.yml](../../.github/workflows/ci.yml) and [turbo.json](../../turbo.json) together, or leave them.

## Check

- [ ] `pnpm turbo build typecheck lint` passes.
- [ ] The tests in [TESTING-STRATEGY.md](TESTING-STRATEGY.md) pass, Payload integration included on a fresh `_test` database.
- [ ] `git grep -n -i atelier` returns only what you chose to keep.
- [ ] The store ids in the stores and RevenueCat match the plan files.
