# Commands

Run everything from the repository root. Root scripts wrap Turborepo or `pnpm --filter`, so you never need to `cd` into an app.

## Setup

| Command | What it does |
| --- | --- |
| `pnpm install` | Installs the workspace from `pnpm-lock.yaml`, applies `patches/`, then copies the web runtimes (`postinstall`) |
| `pnpm doctor` | Checks Node, pnpm, the install, the Viro fork, env files and native tools. Read-only; exits 1 on a required failure |
| `pnpm env:init [development\|staging\|production]` | Copies `.env.example` to `.env.local`, or `.env.<env>.example` to `.env.<env>.local`. Never overwrites |
| `pnpm clean` | Deletes build output and caches (`.next`, `.expo`, `storybook-static`, `.turbo`, `dist`). Leaves source, env files and `node_modules` |

## Develop

| Command | What it does |
| --- | --- |
| `pnpm dev` | Every app's `dev` task through Turborepo |
| `pnpm dev:web` | Next.js dev server on http://localhost:3000 |
| `pnpm dev:mobile` | Metro for an installed development build (checks the Viro fork first) |
| `pnpm dev:storybook` | Storybook on http://localhost:6006 |
| `pnpm ios` | Builds and runs the iOS development build (`expo run:ios`) |
| `pnpm android` | Builds and runs the Android development build (`expo run:android`) |
| `pnpm android:quest` | Same, `questDebug` variant for Meta Quest |
| `pnpm android:pico` | Same, `picoDebug` variant for PICO |

## Build and serve

| Command | What it does |
| --- | --- |
| `pnpm build` | Production build of every package and app through Turborepo (cached) |
| `pnpm build:web` | Production build of the web app only |
| `pnpm start` | Serves the last `build:web` output on http://localhost:3000 |
| `ATELIER_LABS=1 pnpm build:web` | Production build with the Starter labs left on |

Store builds of the native app go through EAS; see [Deployment](DEPLOYMENT.md).

## Data

| Command | What it does |
| --- | --- |
| `pnpm seed` | Validates `packages/assets/seed/products.json` against its images, the material list, the lead products and the generated `catalog.ts`, and prints a summary. Read-only |
| `pnpm seed --json` | Prints the validated catalog as JSON |
| `pnpm seed --target payload` | Writes the catalog to Payload. Arrives with W5's product collections; until then it explains and exits 1 |
| `pnpm db:migrate` | Runs pending Payload migrations against `DATABASE_URL` for the current `APP_ENV` |
| `pnpm db:migrate:status` | Lists migrations and whether each ran |
| `pnpm db:migrate:create <name>` | Writes a new migration from collection changes |
| `pnpm db:types` | Regenerates Payload's TypeScript types |

The `db:*` commands load the root env files first through `tooling/with-env.mjs`, which runs any command with the same environment the apps get (`node tooling/with-env.mjs <command>`). See [Backend](BACKEND.md) for the database and the seed.

## Quality gates

| Command | What it does |
| --- | --- |
| `pnpm check` | `typecheck`, `lint` and `test` everywhere, then `verify:routes` and `verify:rive`. Run before you push |
| `pnpm typecheck` · `pnpm lint` · `pnpm test` | One gate across the workspace |
| `pnpm verify:routes` | Route files in both apps match `packages/app/navigation/registry.ts` |
| `pnpm verify:rive` | `.riv` files match `contract.ts` and `manifest.json` |
| `pnpm verify:nitro-pods` | Nitro V1 pods compile every Apple source nitrogen generated |
| `pnpm verify:pico-graph` | `@expo-pico/core` (Android-only native code) stays out of the iOS bundle |
| `pnpm spatial:verify-android` · `pnpm spatial:verify-typegpu` | Spatial toolchain checks |

## Generate and build assets

| Command | What it does |
| --- | --- |
| `pnpm gen domain <kebab-name>` | Scaffolds `packages/app/<name>/` (repository, service, queries, schemas, types, permissions, hooks) |
| `pnpm gen feature <kebab-name>` | Scaffolds `packages/app/features/<name>/` with native and web screen files |
| `pnpm gen component <PascalName>` | Scaffolds a component and its story in `packages/ui` |
| `pnpm --filter @acme/theme build` | Regenerates `theme.css` and `theme-native.css` from `tokens.ts` |
| `pnpm rive:build` | Rebuilds the `.riv` files (needs the Rive CLI) |
| `pnpm spatial:prepare-web` · `pnpm skia:prepare-web` | Re-copies the Viro or Skia web runtime into `public/` |

## Choosing an environment

Every command that loads env files reads `APP_ENV` (`development` by default):

```bash
APP_ENV=staging pnpm build:web
APP_ENV=production pnpm start
```

Which files each environment loads, and in what order: [Environments](ENVIRONMENT.md).

## Running one task in one package

```bash
pnpm --filter web lint
pnpm turbo build --filter=web...     # web and everything it depends on
```

Turborepo filters: https://turborepo.com/docs/crafting-your-repository/running-tasks

[Back to the docs index](README.md)
