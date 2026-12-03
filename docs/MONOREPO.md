# Monorepo map

One pnpm workspace, one Turborepo pipeline, five apps and ten packages. Apps are thin: routes, platform config, native modules and server hosts. Everything a screen renders lives in a package, so the phone, the headset and the browser run the same code.

```text
universal-spatial-starter/
├── apps/
│   ├── mobile/        Expo Router app: iPhone, iPad, Android phones and foldables, Quest, PICO
│   ├── web/           Next.js App Router app: the ATELIER storefront on the web, and /payload-api
│   ├── storybook/     Storybook 10 on Vite: component stories, a11y and interaction tests
│   ├── admin-vite/    The Payload admin on TanStack Start and Vite, at /admin
│   └── medusa/        Medusa 2 backend: prices, stock, carts, orders, Medusa Admin
├── packages/
│   ├── app/           @acme/app      Screens, navigation registry, storefront logic, content reads, screen copy
│   ├── ui/            @acme/ui       Universal components, adaptive panes, motion recipes, icons
│   ├── spatial/       @acme/spatial  Rive and Viro hosts, spatial layouts, the product 3D model stage
│   ├── camera/        @acme/camera   Camera Lab: VisionCamera 5 + on-device EfficientDet-Lite0
│   ├── theme/         @acme/theme    Design tokens, generated theme.css / theme-native.css
│   ├── assets/        @acme/assets   Fonts, bundled images, Rive files, the ATELIER seed catalog
│   ├── auth/          @acme/auth     The one Better Auth client for web and native, the Medusa session
│   ├── payload/       @acme/payload  Payload v4 config, Better Auth, collections, migrations, seeds
│   └── config/        @acme/config   Shared TypeScript, ESLint and Prettier presets
├── tooling/           Install hooks, CI verifiers, asset builders, the seed runner and the `pnpm gen` scaffolder
├── vendor/            Vendored tarballs pnpm cannot fetch from a registry (Viro fork, nitro-canvas)
├── patches/           pnpm patches, applied on install
├── internal/          Build-process material, left out of release archives (see .gitattributes)
└── docs/              You are here
```

## Apps

| App | Package name | What it is | Entry points |
| --- | --- | --- | --- |
| [`apps/mobile`](../apps/mobile) | `mobile` | Expo SDK 58 / React Native 0.88 app. Native tabs on compact phones, a native rail on tablets and unfolded foldables. Quest and PICO are Android build variants. | `app/` (Expo Router routes, including `(tabs)/account/*` and `products/[slug].tsx`), `app.config.ts`, `eas.json`, `modules/` (local Expo modules: `atelier-navigation`, `native-navigation`, `reserved-regions`), `plugins/withNitroV1Pods.js`, `src/xr/` |
| [`apps/web`](../apps/web) | `web` | Next.js 16 App Router with Turbopack and the React Compiler. Renders the same `@acme/app` screens through react-native-web, and serves Payload and Better Auth at `/payload-api` for the storefront. | `app/(shell)/` (routes, including `account/*` and `products/[slug]`), `app/labs/directions/` (the design-direction routes, labs only), `lib/labs.ts`, `scripts/next.mjs` (loads the root `.env*` before Next starts), `app/payload-api/[...slug]/route.ts` (calls `@acme/payload/handler`; this origin is `BETTER_AUTH_URL`) |
| [`apps/storybook`](../apps/storybook) | `storybook` | Storybook 10 with `@storybook/react-vite`, the a11y addon and Vitest browser tests. Stories live next to components in `packages/ui`. | `.storybook/`, `vitest.config.ts` |
| [`apps/admin-vite`](../apps/admin-vite) | `admin-vite` | The Payload admin on `@payloadcms/tanstack-start` and Vite, built for Vercel by Nitro's `vercel` preset. It serves `/admin` and its own copy of `/payload-api` on the same `@acme/payload` config. `/` redirects to `/admin`. | `src/routes/_payload/` (`admin.$.tsx`, `payload-api.$.ts`), `vite.config.ts` (dev port 5174, `strictPort`), `vercel.json` |
| [`apps/medusa`](../apps/medusa) | `medusa` | Medusa 2.23.1: prices, stock, carts, orders and payments on its own database, with Medusa Admin at `/app`. It syncs products into Payload and accepts Better Auth sign-ins. See [ADR 0012](adr/0012-medusa-backend.md). | `medusa-config.ts`, `src/env.ts`, `src/api/` (store identity routes, admin Payload routes), `src/subscribers/` and `src/workflows/` (the Payload sync), `src/admin/` (the Payload widget and the Settings > Payload page), `src/scripts/` (`seed`, `seed-catalog`), `integration-tests/`, `.env.example` |

Thin routes: every route file in `apps/mobile/app` and `apps/web/app` imports a screen from `@acme/app` and renders it. Logic does not live in route files. `apps/admin-vite` and `apps/medusa` are server apps: neither renders a storefront screen.

## Packages

All packages are internal (`"private": true`, version `0.0.0`) and consumed as TypeScript source through their `exports` maps. There is no package build step except `@acme/theme`'s CSS.

| Package | Public entry points (`exports`) | Owns |
| --- | --- | --- |
| [`@acme/app`](../packages/app) | `.` plus explicit subpaths under `navigation/`, `screens/` (labs, `roots/`, `account/`, `shell/`, `labs/directions/`), `storefront/`, `content/` (`model`, `load`, `PageSections`), `account/use-guest-bag-merge`, `copy/` and `providers/safe-area`. The full list is in its `package.json` | Every screen, including the account screens and the product page, the navigation registry (`navigation/registry.ts`), the shell model, the bag store, catalog and price quoting, the Payload content reads, and the copy for each screen |
| [`@acme/ui`](../packages/ui) | `.`, `./tw`, `./primitives`, `./html`, `./native`, `./icons`, `./adaptive-panes`, `./adaptive-panes/parts`, `./adaptive-navigation`, `./motion-recipes`, `./motion-recipes/web`, `./gpu`, `./three`, `./skia-wasm`, `./neon`, `./elements`, `./bento`, `./bento/rules`, `./Photo`, `./progress`, `./haptics`, `./admin` | Components and their stories, adaptive panes and navigation, Kinetrell motion recipes, Skia / WebGPU / TypeGPU / three.js surfaces, the bento grid rules Payload validates against |
| [`@acme/spatial`](../packages/spatial) | `.`, `./rive`, `./product-model` | `RivePanel`, `RiveStage`, `SpatialRivePanel`, `OrbitLabScene`, the Viro experience and availability checks, per-platform layout hosts, and the product page's 3D model stage |
| [`@acme/camera`](../packages/camera) | `.` | `CameraLab` (native; the web build renders nothing), the detection pipeline and the lab state machine. Model and checksum: [`packages/camera/assets/MODEL.md`](../packages/camera/assets/MODEL.md) |
| [`@acme/theme`](../packages/theme) | `.`, `./theme.css`, `./theme-native.css`, `./switch` | `tokens.ts` is the only place a hex value may appear. `pnpm --filter @acme/theme build` regenerates both CSS files |
| [`@acme/assets`](../packages/assets) | `.`, `./rive`, `./images`, `./images/keys`, `./seed/catalog` | Fonts, the bundled starter images and their keys, `.riv` files and their `manifest.json` / `contract.ts`, and the ATELIER seed (`seed/products.json`, `seed/catalog.ts`, `seed/media/`) |
| [`@acme/auth`](../packages/auth) | `.` | The one auth client web and native share: `createAuth` (Better Auth with passkeys), `createCommerceSession` (turns a Better Auth session into a Medusa customer session), the auth paths and the password policy |
| [`@acme/observability`](../packages/observability) | `.`, `./runtime`, `./hub`, `./sentry/expo`, `./sentry/next-client`, `./sentry/next-server` | Sentry for web, the web server and native: one hub, sampling by `APP_ENV`, and the scrubber that keeps tokens and personal data out of events. [README](../packages/observability/README.md) |
| [`@acme/payload`](../packages/payload) | `./config`, `./access`, `./roles`, `./env`, `./bags`, `./staged-upload`, `./handler` | Server only. The Payload config, Better Auth options, the collections (`users`, `service-accounts`, `media`, `bags`, `pages`, `products`, `product-options`, `option-values`, `materials` and `spatial-models`), page blocks, access rules, environment checks, migrations (`src/migrations`), the Medusa price and stock panel, and the `seed:admin` and `seed:content` commands. See [Backend](BACKEND.md) |
| [`@acme/config`](../packages/config) | `./typescript/*`, `./eslint/*`, `./prettier`, `./jest-rsc-preset.js` | Shared tool presets; every package's `tsconfig.json` and `eslint.config.*` extend these |

### How the packages depend on each other

```mermaid
flowchart LR
  mobile[apps/mobile] --> app["@acme/app"]
  mobile --> auth["@acme/auth"]
  mobile --> camera["@acme/camera"]
  mobile --> spatial["@acme/spatial"]
  mobile --> ui["@acme/ui"]
  mobile --> theme["@acme/theme"]
  web[apps/web] --> app
  web --> auth
  web --> camera
  web --> spatial
  web --> ui
  web --> theme
  web --> assets["@acme/assets"]
  web --> payload["@acme/payload"]
  storybook[apps/storybook] --> ui
  storybook --> theme
  admin[apps/admin-vite] --> payload
  medusa[apps/medusa]
  app --> ui
  app --> auth
  app --> spatial
  app --> camera
  app --> theme
  app --> assets
  spatial --> ui
  spatial --> theme
  spatial --> assets
  camera --> ui
  ui --> theme
  mobile --> obs["@acme/observability"]
  web --> obs
  app --> obs
  ui --> obs
  spatial --> obs
  payload --> ui
  payload --> assets
  ui -.-> assets
  payload -.-> app
```

Arrows point from a consumer to what it imports; a dotted arrow is a dev dependency. `@acme/config` is a dev dependency of everything and is left off the graph. `apps/medusa` imports no `@acme/*` package: it reaches Payload over REST (`PAYLOAD_SERVER_URL` in `apps/medusa/.env`), and `seed:catalog` reads `packages/assets/seed/products.json` from disk.

## Where new code goes

| You are adding | Put it in | Then |
| --- | --- | --- |
| A screen | `packages/app/screens/` | Add a thin route file to both `apps/mobile/app` and `apps/web/app`, add or flip its entry in `packages/app/navigation/registry.ts` to `live`, and run `pnpm verify:routes` |
| A component | `packages/ui/` with a `.stories.tsx` beside it | Export it from the matching entry point in `packages/ui/package.json`; `pnpm gen component <PascalName>` scaffolds the files |
| A domain (repository, service, queries, schemas) | `packages/app/<domain>/` | `pnpm gen domain <kebab-name>` scaffolds the folders |
| A design token | `packages/theme/tokens.ts` | `pnpm --filter @acme/theme build` |
| A pure-JS dependency | The package that imports it | Add it to the `catalog:` in `pnpm-workspace.yaml` first, then reference `catalog:` from the package |
| A native dependency | `apps/mobile` (and the package that imports it) | Make a new development build: Expo Go cannot load it. Read [ADR 0009](adr/0009-dependency-policy.md) first |
| A local Expo module | `apps/mobile/modules/<name>` | See [ADR 0004](adr/0004-expo-module-or-nitro-per-seam.md) for when to use an Expo module and when to use Nitro |
| A Payload collection or field (content, accounts) | `packages/payload/src/collections/` | Register it in `src/payload.config.ts`, then `pnpm db:migrate:create <name>` and `pnpm db:types`. See [Backend](BACKEND.md) |
| Prices, stock, orders or other commerce logic | `apps/medusa/src/` (`api/`, `workflows/`, `subscribers/`, `modules/`) | `pnpm --filter medusa test`. The [merchant guide](MERCHANT-GUIDE.md) says which system owns which fact |

## Versions and pins

- **Catalog.** Every shared dependency version lives once, in the `catalog:` block of [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Packages reference `catalog:`. `.npmrc` sets `save-exact=true`, so new pins are exact.
- **Overrides.** `pnpm-workspace.yaml` forces one React (19.3.1), one react-native-web and a few build tools for every importer. Each override carries a comment explaining why. Do not remove one without reading it.
- **Vendored packages.** `vendor/reactvision-react-viro-3.3.0-moyo.3.tgz` (the Viro fork, built from [mikevocalz/viro](https://github.com/mikevocalz/viro)) and `vendor/nitro-canvas-in-Vision-0.0.2-rive.5-nitro-v1.0-7894142.tgz`. How each tarball was built, and its checksum, is in the comments in `pnpm-workspace.yaml`. `apps/mobile/scripts/assert-viro-fork.mjs` stops every native command if Viro resolves to the npm release instead.
- **Patches.** `patches/` holds pnpm patches for Rive, autolinking, fast-tflite, react-native-graph, Nitro Modules and Skia. A patch that no longer applies fails `pnpm install` with `ERR_PNPM_PATCH_FAILED`.
- **Held versions.** Packages deliberately kept behind npm `latest`, and why: [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md).
- **Hoisting.** `.npmrc` sets `node-linker=hoisted` (Metro and Expo autolinking need a flat `node_modules`) and `engine-strict=true` (the wrong Node version fails install instead of failing later).

## Turborepo pipeline

[`turbo.json`](../turbo.json) defines `build`, `typecheck`, `lint`, `test` and `dev`.

- `build` depends on upstream `build` (`^build`) and caches `.next/**`, `dist/**` and `storybook-static/**`. Its inputs include the root `.env*` files, so changing an env var invalidates the cache. `admin-vite#build` caches `.vercel/output/**`, and `medusa#build` caches `.medusa/server/**` and `.medusa/types/**`.
- `typecheck` and `lint` run upstream first.
- `test` runs after upstream `build` and passes `PLAYWRIGHT_BROWSERS_PATH` and `ATELIER_TEST_DATABASE_URL` through. `medusa#test` also passes the `DB_*` variables its integration suite needs.
- `dev` is persistent and never cached. It runs the `dev` script of every app that has one: web, mobile, Storybook, admin-vite and Medusa.

Run one task in one app with a filter: `pnpm turbo build --filter=web`. The full command list is in [COMMANDS.md](COMMANDS.md).

## References

- pnpm workspaces: https://pnpm.io/workspaces · catalogs: https://pnpm.io/catalogs · patches: https://pnpm.io/cli/patch
- Turborepo tasks and filtering: https://turborepo.com/docs/crafting-your-repository/running-tasks
- Expo monorepos: https://docs.expo.dev/guides/monorepos/
- Solito (shared Expo + Next.js navigation): https://solito.dev/

[Back to the docs index](README.md)
