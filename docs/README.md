# Docs

Read the first section and you can run, change and ship the starter. The rest explains how it is built, one subject per page.

## Start here

| Page | Read it when |
| --- | --- |
| [Getting started](GETTING_STARTED.md) | You have a fresh clone and want the apps running |
| [Commands](COMMANDS.md) | You want to know what a script does, or which one to run |
| [Seed catalog and products](SEED-CATALOG.md) | Complete product/SKU inventory, seed schema, original and generated media, setup, reconciliation and batched publication |
| [Monorepo map](MONOREPO.md) | You need to know which package owns something, or where new code goes |
| [Environments](ENVIRONMENT.md) | You are setting variables for development, staging or production |
| [Business profiles](BUSINESS-PROFILES.md) | You are running a business other than the furniture demo, or several businesses from one codebase |
| [Customizing](CUSTOMIZING.md) | You are turning the starter into your own product |
| [Troubleshooting](TROUBLESHOOTING.md) | Something fails and you want the cause and the fix |

## Ship

| Page | What it covers |
| --- | --- |
| [Deployment](DEPLOYMENT.md) | Vercel for the web and the admin, EAS for the stores and headsets, a Node host and Postgres for Medusa, the release checklist |
| [Backend](BACKEND.md) | Payload and Better Auth (content, accounts, the admin) and Medusa (prices, stock, orders) on their own Postgres databases: running them, migrations, the sync and the seed data |
| [Auth contract](AUTH-CONTRACT.md) | The sign-in endpoints, sessions on web and native, the session JWT, how Medusa verifies it, and the guest cart merge |
| [Operations](OPERATIONS.md) | Deploy topology, secrets per service, backups of both Neon databases, the nightly reconcile, and runbooks for sync, webhook and sign-in failures |
| [Provider setup and acceptance](integrations/README.md) | Integration ownership, setup guides and what to verify before release |
| [Square](integrations/square.md) | Connecting a Square merchant: Sandbox app setup, every `SQUARE_*` variable, OAuth scopes per capability, the point of sale, Terminal, readers and Tap to Pay, sync, the box office, troubleshooting and what has been verified |
| [Ticketing](TICKETING.md) | Event tickets online and at the box office: capacity, holds, Square card payments, QR admission, refunds, reports and the ATELIER showroom seed |
| [Merchant guide](MERCHANT-GUIDE.md) | Which admin does what: products, prices and stock in Medusa Admin, words, photographs and 3D models in Payload |
| [Testing](TESTING.md) | The CI gates, how to run them, and device evidence |
| [Upgrading](UPGRADING.md) | Pulling starter releases into your project and moving dependencies forward |
| [Release readiness](release/README.md) | The deploy checklist, test strategy, provider test mode and rebranding for Sentry, PostHog, RevenueCat and Stripe |

## How it is built

1. **[Architecture](ARCHITECTURE.md):** three separate questions. What is the layout, what renders inside each panel, and who hosts the panel?
2. **[Layouts](LAYOUT_SYSTEM.md):** the Standard layout (navigation, content, inspector) and the Game layout (controls, stage, HUD), and how both survive phone, foldable and spatial changes.
3. **[Responsive shell](RESPONSIVE-SHELL.md):** tabs, rail and drawer across window sizes.
4. **[Components](COMPONENTS.md):** the React-facing API of the shared components.
5. **[Design system](DESIGN_SYSTEM.md):** tokens, theming and the generated CSS. Design records are in [design/](design/).
6. **[Motion](KINETRELL_MOTION.md):** how Kinetrell, Reanimated and the web motion recipes divide the work. The grammar and tokens are in [motion/GRAMMAR.md](motion/GRAMMAR.md).
7. **[Rive](RIVE.md):** Rive artboards as interactive renderers, and the contract that `pnpm verify:rive` checks.
8. **[Skia on the web](SKIA_WASM.md):** how the Skia wasm runtime is loaded.
9. **[ATELIER navigation](navigation/README.md):** device policy, native API compatibility and test evidence.
10. **[Camera and XR](CAMERA_AND_XR.md):** Camera Lab, on-device detection, and XR sensing on each headset.
11. **[Mobile and foldables](MOBILE_AND_FOLDABLES.md):** rail, split panes, inspector and reserved regions.
12. **[Platforms](PLATFORMS.md):** what each platform adapter must prove, and what has been checked on hardware.

## What the app shows

ATELIER, the furniture storefront, is the product: Home, Shop, Studio, Saved and Bag, plus Showroom, Inbox, Account, product and account screens (sign in, sign up, verify email, forgot and reset password). Five starter labs sit beside it and teach one technique each:

| Lab | Route | What it teaches |
| --- | --- | --- |
| Showcase | `/` under labs | Composition, theme and capability diagnostics |
| Native | `/native` | Native rail, list-detail and inspector. Camera Lab opens from its "Scan with Camera Lab" button |
| Hybrid | `/hybrid` | Native side panels around a Rive center, with typed Rive events |
| Game | `/game` | The Game layout and a short playable loop |
| Immersive | `/immersive` | A Viro or three.js world with a Rive HUD |

Labs are on in development and off in production unless `ATELIER_LABS=1`. The web app also has three design-direction routes under `/labs/directions/`. The full list, including the routes still `planned`, is [`packages/app/navigation/registry.ts`](../packages/app/navigation/registry.ts).

## Records

- [Architecture decisions](adr/): one dated ADR per decision, such as [ADR 0020](adr/0020-square-token-routes.md) on how Payload hands Square tokens to Medusa. Each records what was true when it was written; where a newer page differs, the newer page wins.
- [Dependencies held back](DEPENDENCIES-HELD.md), and the [source provenance](SOURCE_PROVENANCE.md) of every image and model.
- [Performance budgets and baselines](perf/).

## Reading rules

- "Snippet: proposed" marks an API shape, not a shipping symbol.
- "Device verified" needs evidence: logs, a video or screenshot, the exact device and OS, the build and the permission state.
- Official sources outrank these docs when an API changes. Update the code and the doc in the same PR.
- No screenshot or status badge may imply that something works when it has not been run.

[Back to the README](../README.md)
