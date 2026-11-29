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

## Routes and CI

**`pnpm verify:routes` fails.**
A route file was added or removed in `apps/mobile/app` or `apps/web/app` without a matching change in `packages/app/navigation/registry.ts`, or a nav surface would show a `planned` route. Add the entry, or flip its `status` to `live` in the same PR as the route file.

**`pnpm verify:rive` fails.**
A `.riv` file in `packages/assets/rive` no longer matches `contract.ts` or `manifest.json`. Rebuild with `pnpm rive:build` (needs the Rive CLI) and commit the output. See [RIVE.md](RIVE.md).

**`pnpm verify:nitro-pods` fails.**
A Nitro V1 pod no longer compiles every Apple source nitrogen generated, which leaves that native view unregistered on iOS. Re-run nitrogen in the package and commit its output with the change.

**Payload refuses to start: "Payload refuses to start in production without …" or "BETTER_AUTH_SECRET is required in production".**
A production or staging build (`NODE_ENV=production`) is missing a backend variable. Set the ones the message names in the host for that environment; the list is in [Environments](ENVIRONMENT.md#payload-and-better-auth-built-in-w4a).

**"Server-only values are exposed under a public prefix".**
A secret or a database URL sits under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name, which would put it in the client bundle. Rename the variable without the prefix. This check runs in every environment.

**`/payload-api` fails locally, or `pnpm db:migrate` cannot connect.**
Postgres is not running, or `DATABASE_URL` in `.env.local` does not match it. Start the container from [Backend](BACKEND.md#run-it-locally), then run `pnpm db:migrate`.

## FAQ

**Do I need a database or API keys to try it?**
Not for the storefront. Every screen runs from the bundled seed catalog and local state. The backend at `/payload-api` (Payload and Better Auth) needs a local Postgres; see [Backend](BACKEND.md).

**Can I use npm or yarn?**
No. The workspace relies on pnpm catalogs, overrides, patches and `node-linker=hoisted`.

**Can I drop the headset targets?**
Yes. Quest and PICO are build variants of the same Android app, so you can ship phone, tablet and web without ever building them. Viro stays a dependency because the Immersive lab uses it on every platform. See [Customizing](CUSTOMIZING.md).

**Where do I ask for help?**
Open an issue on [the repository](https://github.com/mikevocalz/universal-spatial-starter/issues) with the command you ran, the full output and the output of `pnpm doctor`.

[Back to the docs index](README.md)
