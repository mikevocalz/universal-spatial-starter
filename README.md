# Universal Spatial Starter

One TypeScript codebase for iPhone, iPad, Android phones and foldables, Meta Quest, PICO and the web, with visionOS as a planned target. Expo and Next.js share every screen through a pnpm + Turborepo monorepo, and **ATELIER**, a furniture storefront, shows how a real product is built on it.

[Get started](docs/GETTING_STARTED.md) · [Commands](docs/COMMANDS.md) · [Monorepo map](docs/MONOREPO.md) · [Environments](docs/ENVIRONMENT.md) · [All docs](docs/README.md)

## What you get

- **Two apps, one set of screens.** `apps/mobile` (Expo SDK 58, React Native 0.88, Expo Router) and `apps/web` (Next.js 16, Turbopack, React Compiler) render the same screens from `@acme/app`. Route files are thin.
- **Native navigation that adapts.** Native tabs on compact phones, a native rail on tablets and unfolded foldables, a drawer for everything else. One [navigation registry](packages/app/navigation/registry.ts) drives every surface, and `pnpm verify:routes` keeps it honest.
- **Headsets as build variants.** Quest and PICO are Android flavors of the same app (`pnpm android:quest`, `pnpm android:pico`). visionOS is designed for in [PLATFORMS.md](docs/PLATFORMS.md) but has no build target yet.
- **Spatial and motion.** Rive panels and stages, a Viro 3D scene (vendored SDK 58 fork), Skia, WebGPU and three.js surfaces, and [Kinetrell](https://github.com/mikevocalz/Kinetrell) motion recipes that run on native and web.
- **Camera Lab.** VisionCamera 5 with on-device EfficientDet-Lite0 detection on every native target. The web build has no camera.
- **A design system.** Tokens in one file (`packages/theme/tokens.ts`), generated CSS for Uniwind and Tailwind 4, components with Storybook 10 stories, a11y checks and interaction tests.
- **Seed data.** A 50-product ATELIER catalog with photography and materials, validated by `pnpm seed`.
- **Three environments.** `development`, `staging` and `production` env templates with every variable the stack needs, loaded by one script for both apps.
- **Guard rails in CI.** Typecheck, lint, tests, route and Rive contract checks, Expo prebuild, both production exports and bundle-size budgets on every PR.

## Status

| Area | State |
| --- | --- |
| Mobile and web apps, adaptive shell, ATELIER Shop, Spaces, Showroom, Inbox, Account, Search, Bag, Notifications | Built: 8 live routes, plus 3 web-only design-direction routes |
| Starter labs: Showcase, Native, Hybrid (Rive), Game, Immersive (Viro) | Built. On in development, off in production unless `ATELIER_LABS=1` |
| Camera Lab, Rive, Viro, Quest and PICO variants | Built. Hardware checks are listed in [PLATFORMS.md](docs/PLATFORMS.md) |
| Seed catalog and `pnpm seed` validation | Built |
| Backend: Payload v4 and Better Auth on Postgres (Neon outside development), at `/payload-api` | Built (W4a): users, sign-in, media and the bag merge. Sign-in screens and the admin UI come next; see [Backend](docs/BACKEND.md) |
| Products in Payload, Stripe, RevenueCat, PostHog and Sentry | Planned. Env names are in the templates |
| `pnpm seed --target payload` | Arrives with W5's product collections |

The registry also lists 33 `planned` routes (orders, checkout, consultations and more). Nav surfaces never show a planned route.

## Quick start

You need **Node 24.22.3** (see [`.nvmrc`](.nvmrc)) and **pnpm 12.22.0** through [Corepack](https://nodejs.org/api/corepack.html). Native builds also need [Xcode](https://developer.apple.com/xcode/) (iOS) or [Android Studio](https://developer.android.com/studio) (Android, Quest, PICO).

```bash
git clone https://github.com/mikevocalz/universal-spatial-starter.git
cd universal-spatial-starter
nvm use && corepack enable
pnpm install
pnpm doctor          # checks Node, pnpm, the install and your env files
pnpm dev:web         # http://localhost:3000
```

No API keys or database are needed to run the storefront. The backend at `/payload-api` needs a local Postgres; see [Backend](docs/BACKEND.md). When you want to set variables, `pnpm env:init` creates `.env.local` from the template.

Native apps run as [development builds](https://docs.expo.dev/develop/development-builds/introduction/), not in Expo Go:

```bash
pnpm ios             # iPhone or iPad simulator
pnpm android         # Android phone, tablet or foldable
pnpm android:quest   # Meta Quest (questDebug)
pnpm android:pico    # PICO (picoDebug; set PICO_APP_ID first)
pnpm dev:mobile      # Metro only, once a development build is installed
```

The full walkthrough is in [Getting started](docs/GETTING_STARTED.md).

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Every app in watch mode through Turborepo |
| `pnpm dev:web` · `pnpm dev:mobile` · `pnpm dev:storybook` | One app |
| `pnpm ios` · `pnpm android` · `pnpm android:quest` · `pnpm android:pico` | Build and run a native development build |
| `pnpm build` · `pnpm build:web` | Production build of everything, or of the web app |
| `pnpm start` | Serve the web production build |
| `pnpm seed` | Validate the ATELIER seed catalog |
| `pnpm check` | Typecheck, lint, test, route and Rive guards: run it before you push |
| `pnpm doctor` · `pnpm env:init` · `pnpm clean` | Check the setup, create env files, remove build output |
| `pnpm gen domain <name>` · `pnpm gen component <Name>` | Scaffold a domain or a component |

Every script, with flags and environment selection, is in [COMMANDS.md](docs/COMMANDS.md).

## Layout

```text
apps/mobile       Expo app: phone, tablet, foldable, Quest, PICO
apps/web          Next.js app: the ATELIER storefront on the web
apps/storybook    Storybook 10: stories, a11y and interaction tests
packages/app      Screens, navigation registry, storefront logic, copy
packages/ui       Components, adaptive panes, motion recipes, icons
packages/spatial  Rive and Viro hosts, spatial layouts
packages/camera   Camera Lab
packages/theme    Design tokens and generated CSS
packages/assets   Fonts, images, Rive files, the seed catalog
packages/config   Shared TypeScript, ESLint and Prettier presets
tooling/          Scripts behind the root commands and CI guards
```

What each package exports and where new code goes: [Monorepo map](docs/MONOREPO.md).

## Environments

`APP_ENV` picks `development` (the default), `staging` or `production`. Both apps load the matching root env files through [`tooling/env.mjs`](tooling/env.mjs):

```bash
pnpm env:init staging              # creates .env.staging.local from .env.staging.example
APP_ENV=staging pnpm build:web     # builds the web app against staging values
```

On Vercel and EAS, `APP_ENV` follows the deployment (Vercel Preview and the EAS `preview` profile are staging), and secrets live in the host's settings, not in files. Every variable, which app reads it and where to get it: [ENVIRONMENT.md](docs/ENVIRONMENT.md).

## Deploy

- **Web:** a [Vercel](https://vercel.com/docs/monorepos) project with root directory `apps/web`. Set the variables from `.env.production.example` in the project settings.
- **Mobile:** [EAS Build](https://docs.expo.dev/build/introduction/) profiles `development`, `preview` (staging) and `production` in [`apps/mobile/eas.json`](apps/mobile/eas.json), then [EAS Submit](https://docs.expo.dev/submit/introduction/) for the stores.

Step by step, with headset distribution: [Deployment](docs/DEPLOYMENT.md).

## Make it yours

Rename the app, swap the palette and copy, replace the catalog and drop the platforms you don't ship: [Customizing](docs/CUSTOMIZING.md). Pull later starter releases with [Upgrading](docs/UPGRADING.md). When something breaks: [Troubleshooting](docs/TROUBLESHOOTING.md).

## Docs

| Start here | Build | Ship |
| --- | --- | --- |
| [Getting started](docs/GETTING_STARTED.md) | [Architecture](docs/ARCHITECTURE.md) | [Environments](docs/ENVIRONMENT.md) |
| [Commands](docs/COMMANDS.md) | [Components](docs/COMPONENTS.md) | [Deployment](docs/DEPLOYMENT.md) |
| [Monorepo map](docs/MONOREPO.md) | [Design system](docs/DESIGN_SYSTEM.md) | [Backend](docs/BACKEND.md) |
| [Customizing](docs/CUSTOMIZING.md) | [Platforms](docs/PLATFORMS.md) | [Testing](docs/TESTING.md) |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | [Rive](docs/RIVE.md) · [Motion](docs/KINETRELL_MOTION.md) · [Camera and XR](docs/CAMERA_AND_XR.md) | [Upgrading](docs/UPGRADING.md) |

Decisions are recorded as [ADRs](docs/adr/). Contribution rules: [CONTRIBUTING.md](CONTRIBUTING.md). Instructions for coding agents: [AGENTS.md](AGENTS.md).

## Where this came from

The starter is derived from [NYC-Mon](https://github.com/mikevocalz/nyc-mon), with shared XR architecture from [viro-external](https://github.com/mikevocalz/viro-external), Expo adaptive patterns from [Moyo Learn](https://github.com/mikevocalz/moyolearn), and motion from [Kinetrell](https://github.com/mikevocalz/Kinetrell). No NYC-Mon story, characters, game assets or private data are in this repo.

## License

MIT. See [LICENSE](LICENSE). Fonts, the detection model and vendored Viro files keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
