# Troubleshooting and FAQ

Each entry is the symptom you see, why it happens, and the fix. If something here is wrong for your setup, fix the entry in the same PR that fixes your problem.

## Install

**`ERR_PNPM_UNSUPPORTED_ENGINE` or "Unsupported engine" on `pnpm install`.**
`.npmrc` sets `engine-strict=true`, and the root `package.json` requires Node `^24.22.3`. Switch to the version in [`.nvmrc`](../.nvmrc) (`nvm use`, `fnm use` or `volta install node@24.22.3`) and install again.

**pnpm is the wrong version.**
Run `corepack enable`. Corepack then uses the `packageManager` pin in `package.json` (pnpm 12.22.0). It is held at 12.22.0 on purpose: 12.23.0 rejects two git-hosted Nitro forks in the lockfile. See [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md).

**`ERR_PNPM_PATCH_FAILED`.**
A package under `patches/` moved to a version its patch was not written for. Either put the package back on the version in the patch's file name, or re-create the patch with `pnpm patch <pkg>@<version>` and `pnpm patch-commit` ([pnpm docs](https://pnpm.io/cli/patch)).

**A brand-new release won't install.**
pnpm's 24-hour release-age gate blocks packages published less than a day ago (`minimumReleaseAgeExclude` in `pnpm-workspace.yaml` lists the few exceptions). Wait out the gate. Do not bypass it: it is a supply-chain check.

**`postinstall` fails while copying web assets.**
`postinstall` runs `tooling/copy-viro-web-assets.mjs`, `tooling/copy-skia-web-assets.mjs` and `tooling/copy-rive-web-runtime.mjs`, which copy wasm runtimes into each app's `public/`. A failure usually means the install did not finish. Run `pnpm install` again, then `pnpm spatial:prepare-web` and `pnpm skia:prepare-web` on their own to see the real error.

## Mobile

**`[Viro] Native/headset development requires the mikevocalz SDK-58 fork.`**
`apps/mobile/scripts/assert-viro-fork.mjs` runs before every native command and found the public npm `@reactvision/react-viro` instead of the vendored fork. Something replaced the catalog pin (an override, a stale `node_modules`, a manual `pnpm add`). Restore the `catalog:` entry in `pnpm-workspace.yaml` and run `pnpm install`.

**`[Spatial] Native/headset Rive panels require the private Nitro canvas package.`**
Same cause for `nitro-canvas-in-Vision`. Restore its vendored catalog pin and run `pnpm install`.

**The app opens in Expo Go and crashes, or a native module is "not found".**
This starter needs a [development build](https://docs.expo.dev/develop/development-builds/introduction/). VisionCamera, Rive, Viro, Skia and the local Expo modules are not in Expo Go. Build one with `pnpm ios` or `pnpm android`. You need a new build whenever you add or change a native dependency, not when you change JavaScript.

**Release build dies at start with "Tried to register two views with the same name VRTAmbientLight".**
Two copies of react-native-web split `@reactvision/react-viro` into two peer variants. The `react-native-web: "catalog:"` override in `pnpm-workspace.yaml` exists to prevent this. Put it back if it was removed, then reinstall.

**The PICO build installs, shows an entitlement dialog and quits.**
PICO OS needs a real app id. Set `PICO_APP_ID` in `.env.local` before `pnpm android:pico`. See [ENVIRONMENT.md](ENVIRONMENT.md).

**iOS build fails because Expo modules are missing after a slow `pod install`.**
The patched autolinking scan times out after 30 seconds on a slow disk. Raise it: `EXPO_MODULES_SCAN_TIMEOUT_MS=120000 pnpm ios`.

**Camera Lab is missing.**
It opens from the "Scan with Camera Lab" button on the Native lab (`/native`), which only exists while the Starter labs are on (development builds). The web build has no camera, so the button is not rendered there.

## Web

**A route I expected is a 404.**
The five starter screens and the `/labs/directions/*` routes are Starter labs: on in development, off in a production build. Run a production build with them on: `ATELIER_LABS=1 pnpm build:web`.

**webpack errors with `RangeError` in `FileSystemInfo`.**
Use Turbopack, the Next 16 default. webpack cannot walk this workspace's symlinked `node_modules` (see the comment at the top of `apps/web/next.config.ts`). Do not pass `--webpack`.

**Env vars from `apps/web/.env.local` are ignored.**
Put them in the root `.env.local`. `apps/web/scripts/next.mjs` loads env files from the workspace root.

**The Shop tab or a product page says it could not load.**
Both read published content from Payload at `/payload-api`. Either the API is down (Postgres is not running, or `pnpm db:migrate` has not run), or, in the native app, `EXPO_PUBLIC_APP_URL` does not reach a running `pnpm dev:web` (it defaults to `http://localhost:3000`). Start the backend from [Getting started](GETTING_STARTED.md#9-run-the-backend-optional), then press Retry.

**The Shop tab shows its empty state.**
The API answered, but no `home` page is published. Load the seed with `pnpm seed --target payload --standalone` (or without `--standalone` when Medusa's sync has created the products), or publish a home page in the admin.

## Admin

**`pnpm --filter admin-vite dev` fails because port 5174 is in use.**
The admin's port is fixed (`strictPort` in `apps/admin-vite/vite.config.ts`), because `ADMIN_URL` and Better Auth's trusted origins name that origin. Stop whatever holds 5174 rather than moving the admin to another port.

**Signing in to the admin fails as if the password were wrong.**
The admin's origin is not on Payload's CORS and CSRF lists or Better Auth's trusted origins, so the sign-in request is refused. Check that `ADMIN_URL` matches the origin in the address bar. In development it defaults to `http://localhost:5174`.

**`seed:admin` says "No account for … Set ADMIN_SEED_PASSWORD to create one".**
The command promotes an existing account by default. Sign up first, or set `ADMIN_SEED_PASSWORD` for that one command so it creates the account.

**`seed:admin` says the account "has not verified its email".**
Anyone can sign up with an address they do not own, so the command will not promote an unverified account. Have the owner verify it, or pass `--allow-unverified` once you know who holds it.

**A 3D model upload fails on a deployed admin.**
The stock model edit view sends replacements in one request, so a file over 4.5 MB can fail on Vercel. For new models up to 25 MB, use **3D models → Upload a 3D model**. Retry an interrupted transfer in the same tab, or reselect the same GLB after a reload. A transfer expires after one hour, and its state is not shared between tabs or browsers. If the final save did not return, check the list for the model before forgetting the transfer and starting again. The uploader never retries an uncertain save automatically.

## Medusa

**Medusa fails during `pnpm dev`.**
`pnpm dev` starts every app, Medusa included, and Medusa needs `apps/medusa/.env` and its own database. Set them up from [Backend](BACKEND.md#run-it-locally), or leave Medusa out: `pnpm turbo dev --filter='!medusa'`.

**"Medusa production is missing: …" or "Medusa against a remote database is missing: …".**
`apps/medusa/src/env.ts` refuses to start in production, or against any database that is not on your machine, without `JWT_SECRET`, `COOKIE_SECRET`, the three CORS lists, `BETTER_AUTH_JWKS_URL` and `BETTER_AUTH_ISSUER` (and, in production, `DATABASE_URL`, plus `DATABASE_URL_UNPOOLED` when `DATABASE_URL` is a Neon pooler host). Set the names the message lists in `apps/medusa/.env` or on the host. The same check refuses Medusa's development default secret.

**Products made in Medusa never show up in Payload.**
The sync needs `PAYLOAD_SERVER_URL` and `PAYLOAD_API_KEY` (a key from a Payload service account) in `apps/medusa/.env`. Settings > Payload in Medusa Admin shows the last sync and any product that failed, with the reason, and has a Sync now button ([merchant guide](MERCHANT-GUIDE.md)).

**Payload's price and stock panel says Medusa is not connected.**
Set `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` in the root env file, then restart the web app and the admin.

## Routes and CI

**`pnpm verify:routes` fails.**
A route file was added or removed in `apps/mobile/app` or `apps/web/app` without a matching change in `packages/app/navigation/registry.ts`, or a nav surface would show a `planned` route. Add the entry, or flip its `status` to `live` in the same PR as the route file.

**`pnpm verify:rive` fails.**
A `.riv` file in `packages/assets/rive` no longer matches `contract.ts` or `manifest.json`. Rebuild with `pnpm rive:build` (needs the Rive CLI) and commit the output. See [RIVE.md](RIVE.md).

**`pnpm verify:nitro-pods` fails.**
A Nitro V1 pod no longer compiles every Apple source nitrogen generated, which leaves that native view unregistered on iOS. Re-run nitrogen in the package and commit its output with the change.

**Payload refuses to start: "Payload refuses to start in production without …" or "BETTER_AUTH_SECRET is required in production".**
A production or staging build (`NODE_ENV=production`) is missing a backend variable. Set the ones the message names in the host for that environment; the list is in [Environments](ENVIRONMENT.md).

**"Server-only values are exposed under a public prefix".**
A secret or a database URL sits under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name, which would put it in the client bundle. Rename the variable without the prefix. This check runs in every environment.

**`/payload-api` fails locally, or `pnpm db:migrate` cannot connect.**
Postgres is not running, or `DATABASE_URL` in `.env.local` does not match it. Start the container from [Backend](BACKEND.md#run-it-locally), then run `pnpm db:migrate`.

## FAQ

**Do I need a database or API keys to try it?**
No API keys. Most screens run from the bundled seed catalog and local state. The Shop home, the product pages, sign-in and the admin need Payload and Better Auth, which need a local Postgres. Medusa needs its own database too, and it is optional. See [Backend](BACKEND.md).

**Can I use npm or yarn?**
No. The workspace relies on pnpm catalogs, overrides, patches and `node-linker=hoisted`.

**Can I drop the headset targets?**
Yes. Quest and PICO are build variants of the same Android app, so you can ship phone, tablet and web without ever building them. Viro stays a dependency because the Immersive lab uses it on every platform. See [Customizing](CUSTOMIZING.md).

**Where do I ask for help?**
Open an issue on [the repository](https://github.com/mikevocalz/universal-spatial-starter/issues) with the command you ran, the full output and the output of `pnpm doctor`.

[Back to the docs index](README.md)
