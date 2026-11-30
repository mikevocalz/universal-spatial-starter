# Deployment

The web storefront and the Payload admin ship to Vercel as two projects, the native app to the App Store, Google Play and the headset stores through EAS, and Medusa to a Node host of your choice, with Postgres as its only service. All of them follow the same three environments: development, staging and production ([Environments](ENVIRONMENT.md)). Nothing in this repo has been deployed to these hosts yet; the steps below follow the config in the repo and the hosts' docs.

| Environment | Web and admin | Native | Medusa |
| --- | --- | --- | --- |
| development | `pnpm dev:web` and `pnpm --filter admin-vite dev` on your machine | `pnpm ios` / `pnpm android`, or the EAS `development` profile | `pnpm --filter medusa dev` |
| staging | Vercel Preview (every branch and PR) | EAS `preview` profile, internal distribution | A staging server and worker |
| production | Vercel Production (`main`) | EAS `production` profile, store submission | A production server and worker |

Run `pnpm check` and `pnpm build` locally before your first deploy. CI runs the same gates on every PR. The provider steps (Sentry, PostHog, RevenueCat, Stripe) are in the [deploy checklist](release/DEPLOY-CHECKLIST.md).

## Web on Vercel

1. Import the repository in Vercel ([monorepos on Vercel](https://vercel.com/docs/monorepos)).
2. Set **Root Directory** to `apps/web` and keep **Include files outside the root directory** on, because the app builds from `packages/*` and `tooling/`.
3. Framework preset: **Next.js**. Leave the install and build commands at their defaults: Vercel runs `pnpm install` at the workspace root (which also runs `postinstall`), then `pnpm build` in `apps/web`, which is `node scripts/next.mjs build`.
4. Set **Node.js Version** to 24.x in Project Settings → Build and Deployment ([Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)).
5. Add the variables from [`.env.production.example`](../.env.production.example) to the **Production** environment and from [`.env.staging.example`](../.env.staging.example) to **Preview** ([environment variables](https://vercel.com/docs/environment-variables)). Mark secrets as **Sensitive**. The storefront needs `NEXT_PUBLIC_SITE_URL`, the backend variables below and, for staging, `ATELIER_LABS=1`.
6. Deploy. `APP_ENV` follows `VERCEL_ENV` automatically (Preview is `staging`, Production is `production`); set it explicitly if you want the choice visible.

Build the same output locally:

```bash
APP_ENV=production pnpm build:web && APP_ENV=production pnpm start
```

The Starter labs are off in a production build. Staging keeps them on with `ATELIER_LABS=1`, so reviewers can reach them; leave it unset in production.

## Native with EAS

Profiles live in [`apps/mobile/eas.json`](../apps/mobile/eas.json). Each one sets `APP_ENV` and the matching [EAS environment](https://docs.expo.dev/eas/environment-variables/), and builds on Node 24.22.3.

| Profile | `APP_ENV` | EAS environment | Distribution | Update channel |
| --- | --- | --- | --- | --- |
| `development` | `development` | development | Internal, development client | `development` |
| `preview` | `staging` | preview | Internal (ad hoc on iOS, APK on Android) | `preview` |
| `production` | `production` | production | Stores, build number auto-increments | `production` |

First time:

```bash
npm install -g eas-cli          # https://docs.expo.dev/build/setup/
cd apps/mobile
eas login
eas init                        # links the project to your Expo account
```

Then add variables per EAS environment, either in the Expo dashboard or with the CLI ([environment variables](https://docs.expo.dev/eas/environment-variables/)):

```bash
eas env:create --environment production --name EXPO_PUBLIC_APP_URL --value https://www.example.com --visibility plaintext
eas env:create --environment production --name SENTRY_AUTH_TOKEN --value <token> --visibility secret
```

Build and submit:

```bash
cd apps/mobile
eas build --profile preview --platform all        # staging builds for testers
eas build --profile production --platform ios
eas submit --profile production --platform ios    # https://docs.expo.dev/submit/introduction/
```

The EAS `production` profile refuses to build unless `EXPO_PUBLIC_APP_URL` is an https origin, because the app sends sign-in credentials to it and reads Payload content from it. Point it at the production web project.

Before the first store build, replace the starter's identity in `apps/mobile/app.config.ts` (name, slug, scheme, `ios.bundleIdentifier`, `android.package`). See [Customizing](CUSTOMIZING.md).

### Headsets

Quest and PICO are Android build variants (`questDebug` and `picoDebug` locally). Each store has its own upload flow:

- **Meta Quest:** the [Meta Horizon Store](https://developers.meta.com/horizon/resources/publish-submit/) takes a release APK signed with your key. Set `EXPO_PUBLIC_META_QUEST_APP_ID` for platform services.
- **PICO:** the [PICO developer platform](https://developer.picoxr.com/) takes the PICO variant. `PICO_APP_ID` is required, or PICO OS quits at launch.

The Android app has three product flavors: `mobile`, `quest` and `pico` (added by the config plugins in `app.config.ts`). The EAS profiles above do not pick a flavor yet, so give each Android release profile a `gradleCommand` such as `:app:bundleMobileRelease`, `:app:assembleQuestRelease` or `:app:assemblePicoRelease` ([EAS build configuration](https://docs.expo.dev/build-reference/apk/)). Locally, `pnpm --filter mobile prebuild` then `./gradlew assembleQuestRelease` in `apps/mobile/android` does the same. This release path has not been run end to end.

## The backend (Payload and Better Auth)

`apps/web` serves Payload and Better Auth at `/payload-api`, and its origin is `BETTER_AUTH_URL`. So the web project on Vercel also needs the backend variables for each environment: the Neon branch's pooled `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, an https `BETTER_AUTH_URL`, and Bunny's zone, password and CDN URL. A Preview or Production deployment without them fails to start the API. Once Medusa runs, add `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` too; without them Payload's customer link endpoint answers 503 and the admin's price and stock panel says Medusa is not connected. The full list is in [Environments](ENVIRONMENT.md).

No deployment runs migrations. Before a release that adds one, run it yourself over the branch's direct connection string:

```bash
APP_ENV=production DATABASE_URL='<direct connection string>' pnpm db:migrate
```

Load content and make the first staff account the same way, against the same environment: `pnpm seed --target payload` and `pnpm --filter @acme/payload seed:admin --email <address>`. Pull requests can get their own Neon branch from [`neon-preview.yml`](../.github/workflows/neon-preview.yml) once its variables are set. See [Backend](BACKEND.md).

## The Payload admin on Vercel

[`apps/admin-vite`](../apps/admin-vite) is a second Vercel project from the same repository. Nitro's `vercel` preset in `vite.config.ts` writes the Build Output API format to `.vercel/output`, and [`apps/admin-vite/vercel.json`](../apps/admin-vite/vercel.json) sets the rest:

1. Import the repository again as a new project and set **Root Directory** to `apps/admin-vite`. Keep **Include files outside the root directory** on.
2. Leave the framework preset, install and build commands to `vercel.json`: no framework, `pnpm install --frozen-lockfile` at the workspace root, then `pnpm --filter admin-vite... build`.
3. Set **Node.js Version** to 24.x.
4. Add the same Payload, Better Auth and Medusa variables as the web project, pointing at the same Neon branch, plus `ADMIN_URL` (this project's own origin). The admin's origin must be on Payload's CORS and CSRF lists and Better Auth's trusted origins, which `ADMIN_URL` feeds.
5. The build does not migrate. Run `pnpm db:migrate` yourself first, as above.

One known limit: a 3D model over 4.5 MB fails to upload through the admin's stock edit view on Vercel, because it sends the file in one request ([W5 follow-ups](evidence/W5/INVENTORY.md)). A deployed admin build has not been checked ([W4 inventory](evidence/W4/INVENTORY.md)).

## Medusa

[`apps/medusa`](../apps/medusa) is a long-running Node server, not a Vercel function, so it needs a Node host. [ADR 0012](adr/0012-medusa-backend.md) and [ADR 0013](adr/0013-medusa-on-postgres-only.md) set what production needs:

- **Its own database, and nothing else.** A separate database in the same Neon project as Payload, never Payload's. `DATABASE_URL` is the pooled host; `DATABASE_URL_UNPOOLED` is the direct host, used for migrations and for the one LISTEN/NOTIFY connection each process keeps. The event bus, workflow engine, locking and caches all live in this database; there is no Redis. Pool sizes and recovery: [runbook](runbooks/medusa-postgres.md).
- **Two processes from one build.** One instance with `MEDUSA_WORKER_MODE=server` serves the API and Medusa Admin. One with `MEDUSA_WORKER_MODE=worker` (and `MEDUSA_DISABLE_ADMIN=true`) runs the subscribers, jobs and the Payload sync. Deploy both together.
- **Secrets and origins.** Production refuses to start without `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS` and `AUTH_CORS`, and without `BETTER_AUTH_JWKS_URL` and `BETTER_AUTH_ISSUER`, which let it trust storefront sign-ins (the audience defaults to the issuer). Set `MEDUSA_BACKEND_URL` to the server's public URL for the admin build, `PAYLOAD_SERVER_URL` and `PAYLOAD_API_KEY` (a Payload service account) for the product sync, and `PAYLOAD_ADMIN_URL` (the admin project's `/admin`) so the product widget in Medusa Admin links to the right host. Every variable is listed in [`apps/medusa/.env.example`](../apps/medusa/.env.example).

`pnpm --filter medusa build` writes the production build to `apps/medusa/.medusa/`, and the app's `start` script runs `medusa start`. Run `pnpm --filter medusa db:migrate` over the direct host before a release; no deployment runs it. When a release adds a payment provider, start one instance before the others (see the runbook). How to install and start the build on your host is in Medusa's [deployment guide](https://docs.medusajs.com/learn/deployment/general) and [worker mode](https://docs.medusajs.com/learn/production/worker-mode) pages. The split server and worker deployment runs in CI as real processes (`pnpm --filter medusa test:infra`); it has not run on a hosted environment.

## Checklist before production

- [ ] `pnpm check` and `pnpm build` pass, and CI is green on the release commit.
- [ ] `ATELIER_LABS` is unset in Vercel Production.
- [ ] Production has its own Neon branch for Payload and its own Medusa database, with `DATABASE_URL_UNPOOLED` set.
- [ ] `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `JWT_SECRET` and `COOKIE_SECRET` are unique to production.
- [ ] `pnpm db:migrate:status` shows every Payload migration applied on the production branch, and `pnpm --filter medusa db:migrate` has run on Medusa's production database.
- [ ] `ADMIN_URL` is the production admin's origin, and Medusa's CORS lists name the production origins.
- [ ] Production has its own Sentry DSNs and `SENTRY_AUTH_TOKEN` ([Sentry setup](observability/sentry.md)).
- [ ] Stripe, RevenueCat, PostHog and Sentry are in, and every one runs in test or sandbox mode by default. Work through the [deploy checklist](release/DEPLOY-CHECKLIST.md) for their per-environment values, migrations, webhooks, Sentry uploads and store products. Production gets its own PostHog project and Sentry DSNs and leaves `REVENUECAT_ALLOW_SANDBOX` unset; live Stripe and RevenueCat Web keys are the owner's switch alone ([section 7](release/DEPLOY-CHECKLIST.md#7-test-to-live-owner-only)).
- [ ] The app identity in `app.config.ts` is yours, not the starter's.

Once it is live, [Operations](OPERATIONS.md) has the topology, the secrets each service holds, database backups and the failure runbooks.

[Back to the docs index](README.md)
