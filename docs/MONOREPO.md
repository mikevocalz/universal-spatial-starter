# Monorepo map

One pnpm workspace, one Turborepo pipeline, three apps and eight packages. Apps are thin: routes, platform config and native modules. Everything a screen renders lives in a package, so the phone, the headset and the browser run the same code.

```text
universal-spatial-starter/
├── apps/
│   ├── mobile/        Expo Router app: iPhone, iPad, Android phones and foldables, Quest, PICO
│   ├── web/           Next.js App Router app: the ATELIER storefront on the web
│   └── storybook/     Storybook 10 on Vite: component stories, a11y and interaction tests
├── packages/
│   ├── app/           @acme/app      Screens, navigation registry, storefront logic, screen copy
│   ├── ui/            @acme/ui       Universal components, adaptive panes, motion recipes, icons
│   ├── spatial/       @acme/spatial  Rive and Viro hosts, spatial layouts, capability checks
│   ├── camera/        @acme/camera   Camera Lab: VisionCamera 5 + on-device EfficientDet-Lite0
│   ├── theme/         @acme/theme    Design tokens, generated theme.css / theme-native.css
│   ├── assets/        @acme/assets   Fonts, bundled images, Rive files, the ATELIER seed catalog
│   ├── payload/       @acme/payload  Payload v4 config, Better Auth, collections, migrations (W4a)
│   └── config/        @acme/config   Shared TypeScript, ESLint and Prettier presets
├── tooling/           Install hooks, CI verifiers, asset builders and the `pnpm gen` scaffolder
├── vendor/            Vendored tarballs pnpm cannot fetch from a registry (Viro fork, nitro-canvas)
├── patches/           pnpm patches, applied on install
├── skills/            Agent skill packs loaded by path (see skills/README.md)
└── docs/              You are here
```

## Apps

| App | Package name | What it is | Entry points |
| --- | --- | --- | --- |
| [`apps/mobile`](../apps/mobile) | `mobile` | Expo SDK 58 / React Native 0.88 app. Native tabs on compact phones, a native rail on tablets and unfolded foldables. Quest and PICO are Android build variants. | `app/` (Expo Router routes), `app.config.ts`, `eas.json`, `modules/` (local Expo modules: `atelier-navigation`, `native-navigation`, `reserved-regions`), `plugins/withNitroV1Pods.js`, `src/xr/` |
| [`apps/web`](../apps/web) | `web` | Next.js 16 App Router with Turbopack and the React Compiler. Renders the same `@acme/app` screens through react-native-web. | `app/(shell)/` (routes), `app/labs/directions/` (W1 design directions, labs only), `lib/labs.ts`, `scripts/next.mjs` (loads the root `.env*` before Next starts), `app/payload-api/[...slug]/route.ts` (serves `@acme/payload` at `/payload-api` until W4c) |
| [`apps/storybook`](../apps/storybook) | `storybook` | Storybook 10 with `@storybook/react-vite`, the a11y addon and Vitest browser tests. Stories live next to components in `packages/ui`. | `.storybook/`, `vitest.config.ts` |

Thin routes: every route file in `apps/mobile/app` and `apps/web/app` imports a screen from `@acme/app` and renders it. Logic does not live in route files.

## Packages

All packages are internal (`"private": true`, version `0.0.0`) and consumed as TypeScript source through their `exports` maps. There is no package build step except `@acme/theme`'s CSS.

| Package | Public entry points (`exports`) | Owns |
| --- | --- | --- |
| [`@acme/app`](../packages/app) | `.`, `./navigation/registry`, `./screens/*`, `./screens/roots/*`, `./screens/shell/WebShell`, `./screens/shell/NativeShell`, `./storefront/catalog`, `./storefront/quote`, `./storefront/parts`, `./storefront/bag-count`, `./copy/*` | Every screen, the navigation registry (`navigation/registry.ts`), the shell model, the bag store, catalog and price quoting, and the copy for each screen |
| [`@acme/ui`](../packages/ui) | `.`, `./tw`, `./primitives`, `./html`, `./native`, `./icons`, `./adaptive-panes`, `./adaptive-navigation`, `./motion-recipes`, `./motion-recipes/web`, `./gpu`, `./three`, `./skia-wasm`, `./neon`, `./elements`, `./bento`, `./Photo`, `./progress`, `./haptics`, `./admin` | Components and their stories, adaptive panes and navigation, Kinetrell motion recipes, Skia / WebGPU / TypeGPU / three.js surfaces |
| [`@acme/spatial`](../packages/spatial) | `.`, `./rive` | `RivePanel`, `RiveStage`, `SpatialRivePanel`, `OrbitLabScene`, the Viro experience and availability checks, per-platform layout hosts |
| [`@acme/camera`](../packages/camera) | `.` | `CameraLab` (native; the web build renders nothing), the detection pipeline and the lab state machine. Model and checksum: [`packages/camera/assets/MODEL.md`](../packages/camera/assets/MODEL.md) |
| [`@acme/theme`](../packages/theme) | `.`, `./theme.css`, `./theme-native.css`, `./switch` | `tokens.ts` is the only place a hex value may appear. `pnpm --filter @acme/theme build` regenerates both CSS files |
| [`@acme/assets`](../packages/assets) | `.`, `./rive`, `./images`, `./seed/catalog` | Fonts, the bundled starter images, `.riv` files and their `manifest.json` / `contract.ts`, and the ATELIER seed (`seed/products.json`, `seed/catalog.ts`, `seed/media/`) |
| [`@acme/payload`](../packages/payload) | `./config`, `./access`, `./roles`, `./env`, `./bags`, `./staged-upload`, `./handler` | Server only. The Payload config, Better Auth options, the `users`, `media` and `bags` collections, access rules, environment checks and migrations (`src/migrations`). See [Backend](BACKEND.md) |
| [`@acme/config`](../packages/config) | `./typescript/*`, `./eslint/*`, `./prettier`, `./jest-rsc-preset.js` | Shared tool presets; every package's `tsconfig.json` and `eslint.config.*` extend these |

### How the packages depend on each other

```mermaid
flowchart LR
  mobile[apps/mobile] --> app
  web[apps/web] --> app
  web --> payload["@acme/payload"]
  storybook[apps/storybook] --> ui
  app["@acme/app"] --> ui["@acme/ui"]
  app --> spatial["@acme/spatial"]
  app --> camera["@acme/camera"]
  app --> assets["@acme/assets"]
  spatial --> ui
  camera --> ui
  ui --> theme["@acme/theme"]
  ui --> assets
  spatial --> assets
```

Arrows point from a consumer to what it imports. `@acme/config` is a dev dependency of everything and is left off the graph.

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

## Versions and pins

- **Catalog.** Every shared dependency version lives once, in the `catalog:` block of [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Packages reference `catalog:`. `.npmrc` sets `save-exact=true`, so new pins are exact.
- **Overrides.** `pnpm-workspace.yaml` forces one React (19.3.1), one react-native-web and a few build tools for every importer. Each override carries a comment explaining why. Do not remove one without reading it.
- **Vendored packages.** `vendor/reactvision-react-viro-3.3.0-moyo.3.tgz` (the Viro fork, built from [mikevocalz/viro](https://github.com/mikevocalz/viro)) and `vendor/nitro-canvas-in-Vision-0.0.2-rive.5-nitro-v1.0-7894142.tgz`. How each tarball was built, and its checksum, is in the comments in `pnpm-workspace.yaml`. `apps/mobile/scripts/assert-viro-fork.mjs` stops every native command if Viro resolves to the npm release instead.
- **Patches.** `patches/` holds pnpm patches for Rive, autolinking, fast-tflite, react-native-graph, Nitro Modules and Skia. A patch that no longer applies fails `pnpm install` with `ERR_PNPM_PATCH_FAILED`.
- **Held versions.** Packages deliberately kept behind npm `latest`, and why: [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md).
- **Hoisting.** `.npmrc` sets `node-linker=hoisted` (Metro and Expo autolinking need a flat `node_modules`) and `engine-strict=true` (the wrong Node version fails install instead of failing later).

## Turborepo pipeline

[`turbo.json`](../turbo.json) defines `build`, `typecheck`, `lint`, `test` and `dev`.

- `build` depends on upstream `build` (`^build`) and caches `.next/**`, `dist/**` and `storybook-static/**`. Its inputs include the root `.env*` files, so changing an env var invalidates the cache.
- `typecheck` and `lint` run upstream first.
- `dev` is persistent and never cached.

Run one task in one app with a filter: `pnpm turbo build --filter=web`. The full command list is in [COMMANDS.md](COMMANDS.md).

## References

- pnpm workspaces: https://pnpm.io/workspaces · catalogs: https://pnpm.io/catalogs · patches: https://pnpm.io/cli/patch
- Turborepo tasks and filtering: https://turborepo.com/docs/crafting-your-repository/running-tasks
- Expo monorepos: https://docs.expo.dev/guides/monorepos/
- Solito (shared Expo + Next.js navigation): https://solito.dev/

[Back to the docs index](README.md)
