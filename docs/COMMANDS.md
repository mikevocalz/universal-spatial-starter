# Commands

Run everything from the repository root. Root scripts wrap Turborepo or `pnpm --filter`, so you never need to `cd` into an app. The admin and Medusa have no root shortcuts: run their scripts with `pnpm --filter admin-vite` and `pnpm --filter medusa`.

## Setup

| Command | What it does |
| --- | --- |
| `pnpm install` | Installs the workspace from `pnpm-lock.yaml`, applies `patches/`, then copies the web runtimes (`postinstall`) |
| `pnpm doctor` | Checks Node, pnpm, the install, the Viro fork, env files and native tools. Read-only; exits 1 on a required failure |
| `pnpm env:init [development\|staging\|production]` | Copies `.env.example` to `.env.local`, or `.env.<env>.example` to `.env.<env>.local`. Never overwrites |
| `pnpm clean` | Deletes build output and caches (`.next`, `.expo`, `storybook-static`, `.turbo`, `dist`). Leaves source, env files and `node_modules`, and does not touch `apps/admin-vite/.vercel` or `apps/medusa/.medusa` |

## Develop

| Command | What it does |
| --- | --- |
| `pnpm dev` | Every app's `dev` task through Turborepo: web, Metro, Storybook, the admin and Medusa. Medusa needs `apps/medusa/.env` and its database, so without them use the one-app commands, or `pnpm turbo dev --filter='!medusa'` |
| `pnpm dev:stack` | The full local stack in one session: Medusa on :9000, the storefront and Payload on :3000, the Payload admin on :5174 and Metro on :8081. Needs both databases and `apps/medusa/.env` ([README](../README.md#run-the-whole-stack-locally)) |
| `pnpm dev:web` | Next.js dev server on http://localhost:3000, with Payload and Better Auth at `/payload-api` |
| `pnpm dev:mobile` | Metro for an installed development build (checks the Viro fork first) |
| `pnpm dev:storybook` | Storybook on http://localhost:6006 |
| `pnpm --filter admin-vite dev` | The Payload admin on http://localhost:5174/admin (the port is fixed, because `ADMIN_URL` and the auth origin lists name it) |
| `pnpm --filter medusa dev` | Medusa on http://localhost:9000, Medusa Admin at http://localhost:9000/app. Reads `apps/medusa/.env` |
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
| `pnpm seed --target payload` | Validates, then loads the catalog into Payload for the current `APP_ENV`, with only that environment's env files loaded. Run `pnpm db:migrate` first. It fills the product documents Medusa's sync created |
| `pnpm seed --target payload --standalone` | The same, but creates the product documents in Payload itself, for a setup with no Medusa |
| `pnpm db:migrate` | Runs pending Payload migrations against `DATABASE_URL` for the current `APP_ENV` |
| `pnpm db:migrate:status` | Lists migrations and whether each ran |
| `pnpm business:status` | Shows the business `BUSINESS_*` resolves to and the business that owns `DATABASE_URL` ([Business profiles](BUSINESS-PROFILES.md)) |
| `pnpm business:provision` | After `pnpm db:migrate` on a new business's database: records that business as its owner |
| `pnpm business:reassign --from <slug>` | Recovery after renaming a business: moves the database's owner from `<slug>` to `BUSINESS_SLUG` |
| `pnpm db:migrate:create <name>` | Writes a new migration from collection changes |
| `pnpm db:types` | Regenerates Payload's TypeScript types |
| `pnpm --filter @acme/payload seed:admin --email <address>` | Makes an existing account staff (`--role` picks the staff role, `--name` sets a name). It creates the account only when `ADMIN_SEED_PASSWORD` is set in the environment. An unverified address is refused unless you pass `--allow-unverified` |
| `pnpm --filter @acme/payload seed:content` | Loads the storefront seed (photographs, materials, products, the home page) into Payload. Add `-- --standalone` to create the products without Medusa. It loads the root `.env` and `.env.local`, so use it for development; for staging or production use `APP_ENV=staging pnpm seed --target payload` |

The `db:*` commands load the root env files first through `tooling/with-env.mjs`, which runs any command with the same environment the apps get (`node tooling/with-env.mjs <command>`). `seed:admin` and `seed:content`, run on their own, read only the root `.env` and `.env.local`. See [Backend](BACKEND.md) for the database and the seed.

### Medusa

Every Medusa command reads `apps/medusa/.env` (copy [`apps/medusa/.env.example`](../apps/medusa/.env.example)) and Medusa's own database, never Payload's.

| Command | What it does |
| --- | --- |
| `pnpm --filter medusa db:migrate` | Runs Medusa's migrations (`medusa db:migrate`) |
| `pnpm --filter medusa seed` | Sets up the store: the US region, the web and app sales channels with a publishable key each, a stock location with parcel, white-glove and return shipping options, the US tax region (Stripe Tax, or Medusa's system provider locally) and the New York City white-glove delivery zone. Running it again changes nothing |
| `pnpm --filter medusa seed:catalog` | Creates the 50 ATELIER products, with variants, prices and stock, from `packages/assets/seed/products.json`, then the Material samples product. Run it after `seed`. Products that exist are left alone |
| `pnpm --filter medusa reconcile` | Runs the nightly Medusa to Payload reconcile now and stores its report (read-only; see [Operations](OPERATIONS.md#the-nightly-reconcile-report)) |
| `pnpm --filter medusa build` · `pnpm --filter medusa start` | Production build into `.medusa/`, and the production server |

## Quality gates

| Command | What it does |
| --- | --- |
| `pnpm check` | `typecheck`, `lint` and `test` everywhere, then `verify:routes` and `verify:rive`. Run before you push. Without `ATELIER_TEST_DATABASE_URL` and `DB_HOST`, the Payload and Medusa database tests are skipped; see [Testing](TESTING.md) |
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

## Catalog and variant-media operations

See [Seed catalog and products](SEED-CATALOG.md) for the complete schema and sequence. These are review-gated operator commands; do not use them against another business.

| Command | Purpose |
| --- | --- |
| `pnpm --filter medusa reconcile:lighting-materials` | Preview three in-place option/variant corrections (requires configured ATELIER runtime and `BUSINESS_SLUG=atelier`); apply only with `ATELIER_LIGHTING_RECONCILE=apply` |
| `node tooling/variant-media/check.mjs packages/assets/seed/variant-media/manifest.json` | Validate JPEG bytes, hashes, exact SKUs, blocked assets and coverage |
| `node --test tooling/variant-media/manifest.test.mjs` | Manifest, source provenance, review holds and batch regression tests |
| `node tooling/variant-media/publish-square.mjs packages/assets/seed/variant-media/manifest.json --batch=N` | Square provider dry-run for one bounded batch; writes additionally require `--apply --reviewed` |

The Payload/Bunny and Medusa link commands and all 13 batch ranges are in the [catalog guide](SEED-CATALOG.md#9-deterministic-13-batch-publication-runbook). The live provider prerequisites and remaining holds must be satisfied before publication.
