# Deployment

The web storefront ships to Vercel, the native app to the App Store, Google Play and the headset stores through EAS. Both follow the same three environments: development, staging and production ([Environments](ENVIRONMENT.md)).

| Environment | Web | Native |
| --- | --- | --- |
| development | `pnpm dev:web` on your machine | `pnpm ios` / `pnpm android`, or the EAS `development` profile |
| staging | Vercel Preview (every branch and PR) | EAS `preview` profile, internal distribution |
| production | Vercel Production (`main`) | EAS `production` profile, store submission |

Run `pnpm check` and `pnpm build` locally before your first deploy. CI runs the same gates on every PR.

## Web on Vercel

1. Import the repository in Vercel ([monorepos on Vercel](https://vercel.com/docs/monorepos)).
2. Set **Root Directory** to `apps/web` and keep **Include files outside the root directory** on, because the app builds from `packages/*` and `tooling/`.
3. Framework preset: **Next.js**. Leave the install and build commands at their defaults: Vercel runs `pnpm install` at the workspace root (which also runs `postinstall`), then `pnpm build` in `apps/web`, which is `node scripts/next.mjs build`.
4. Set **Node.js Version** to 24.x in Project Settings → Build and Deployment ([Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)).
5. Add the variables from [`.env.production.example`](../.env.production.example) to the **Production** environment and from [`.env.staging.example`](../.env.staging.example) to **Preview** ([environment variables](https://vercel.com/docs/environment-variables)). Mark secrets as **Sensitive**. Today only `NEXT_PUBLIC_SITE_URL` and, for staging, `ATELIER_LABS=1` matter.
6. Deploy. `APP_ENV` follows `VERCEL_ENV` automatically (Preview is `staging`, Production is `production`); set it explicitly if you want the choice visible.

Build the same output locally:

```bash
APP_ENV=production pnpm build:web && pnpm start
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

Before the first store build, replace the starter's identity in `apps/mobile/app.config.ts` (name, slug, scheme, `ios.bundleIdentifier`, `android.package`). See [Customizing](CUSTOMIZING.md).

### Headsets

Quest and PICO are Android build variants (`questDebug` and `picoDebug` locally). Each store has its own upload flow:

- **Meta Quest:** the [Meta Horizon Store](https://developers.meta.com/horizon/resources/publish-submit/) takes a release APK signed with your key. Set `EXPO_PUBLIC_META_QUEST_APP_ID` for platform services.
- **PICO:** the [PICO developer platform](https://developer.picoxr.com/) takes the PICO variant. `PICO_APP_ID` is required, or PICO OS quits at launch.

The Android app has three product flavors: `mobile`, `quest` and `pico` (added by the config plugins in `app.config.ts`). The EAS profiles above do not pick a flavor yet, so give each Android release profile a `gradleCommand` such as `:app:bundleMobileRelease`, `:app:assembleQuestRelease` or `:app:assemblePicoRelease` ([EAS build configuration](https://docs.expo.dev/build-reference/apk/)). Locally, `pnpm --filter mobile prebuild` then `./gradlew assembleQuestRelease` in `apps/mobile/android` does the same. This release path has not been run end to end.

## The backend (Payload and Better Auth)

Today `apps/web` serves Payload and Better Auth at `/payload-api`, so the web project on Vercel also needs the backend variables for each environment: the Neon branch's pooled `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, an https `BETTER_AUTH_URL`, and Bunny's zone, password and CDN URL. A Preview or Production deployment without them fails to start the API. The full list is in [Environments](ENVIRONMENT.md#payload-and-better-auth-built-in-w4a).

No deployment runs migrations. Before a release that adds one, run it yourself over the branch's direct connection string:

```bash
APP_ENV=production DATABASE_URL='<direct connection string>' pnpm db:migrate
```

Pull requests can get their own Neon branch from [`neon-preview.yml`](../.github/workflows/neon-preview.yml) once its variables are set. In W4c the API moves to `apps/admin-vite`, a second Vercel project, at the same paths. See [Backend](BACKEND.md).

## Checklist before production

- [ ] `pnpm check` and `pnpm build` pass, and CI is green on the release commit.
- [ ] `ATELIER_LABS` is unset in Vercel Production.
- [ ] Production uses live Stripe keys, the production RevenueCat keys, and its own Neon branch, PostHog project and Sentry projects.
- [ ] `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` are unique to production.
- [ ] `pnpm db:migrate:status` shows every migration applied on the production branch.
- [ ] The app identity in `app.config.ts` is yours, not the starter's.

[Back to the docs index](README.md)
