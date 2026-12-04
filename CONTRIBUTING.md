# Contributing to Universal Spatial Starter

Universal Spatial Starter is a working pnpm + Turborepo monorepo: an Expo app (phone, tablet, foldable, Quest, PICO) and a Next.js web app sharing one set of packages, with ATELIER as the reference storefront. It is a derivative of [NYC-Mon](https://github.com/mikevocalz/nyc-mon) with that app's lore, credentials, backend and private assets removed. Keep upstream licenses and attribution intact. New here? Start with [Getting started](docs/GETTING_STARTED.md) and the [monorepo map](docs/MONOREPO.md).

## Scope

- Every route is listed in `packages/app/navigation/registry.ts`. `pnpm verify:routes` fails when `apps/mobile/app` or `apps/web/app` gains a route the registry does not list as live, loses a live one, or a nav surface would render a planned one. The five starter screens (`/`, `/native`, `/hybrid`, `/game`, `/immersive`) are the "Starter labs" drawer group behind the `labs` flag.
- Camera Lab is a **modal**, opened from the "Scan with Camera Lab" action on `/native` (`packages/app/screens/NativeScreen.tsx`), never a route of its own. Web has no camera.
- Standard and Game layouts are distinct semantic families; Rive is a renderer that can be placed in either family.
- Meta/PICO/visionOS OS windows and Viro engine panels have different ownership.
- No fake/simulated headset camera feed or prerecorded detection results.

## Before writing code

1. Read [Architecture](docs/ARCHITECTURE.md), [Layouts](docs/LAYOUT_SYSTEM.md), [Components](docs/COMPONENTS.md), [Kinetrell](docs/KINETRELL_MOTION.md), [Rive](docs/RIVE.md), [Camera](docs/CAMERA_AND_XR.md), and [Testing](docs/TESTING.md).
2. Apply [Margelo's API Design skill](https://github.com/margelo/react-native-skills/tree/main/skills/api-design): sketch TypeScript contracts; write success/error/disposal examples; use discriminated unions; typed listeners and correct cleanup; separate preference from hard requirements.
3. Verify current official API docs and the actual installed dependency versions. “Latest npm” means **latest compatible and tested stable** for Expo's native graph, not a blanket forced install.
4. Keep UI components and their stories in shared packages. Navigation routes are thin. Avoid extra architecture files, unrelated generated prompts and markdown clutter in code directories.
5. Standards: no invented APIs (cite installed file + symbol); `tsc --noEmit` is a hard gate; "C++ is Nitro" with Nitrogen output committed first; Zustand is the only app-state authority (bare `useState`/`useReducer` banned for app state); write docs and comments in plain, specific language.

## Branches and checks

Branch from `main` and open the pull request against `main`. Before you open it, run from the repo root:

```sh
pnpm check        # turbo typecheck, lint and test, then verify:routes, verify:rive, verify:radius and verify:colour
pnpm build:web    # Next.js production build
```

CI (`.github/workflows/ci.yml`) also runs `node tooling/verify-semantic-ui.mjs --strict`, `pnpm verify:nitro-pods`, `pnpm spatial:verify-android` after an Android prebuild, `pnpm turbo build typecheck lint`, the Medusa app's own `typecheck`, `lint`, `test` and `build`, and native bundle-size and PICO graph checks (`pnpm verify:pico-graph`). Run the ones your change touches. Several tests need Postgres; [Testing](docs/TESTING.md) has the setup.

A pull request carries one change, its tests, and the docs that change with it (`docs/COMPONENTS.md` for a kit component, `docs/design/CONTRAST.md` for a new colour pair). Fill in the template below; say which checks you ran and on what, and name anything you could not verify.

## Pull request description template

```md
### Problem / user impact
### Current contract and compatibility baseline
### New public API sketch (TypeScript)
### Example: success, failure, cleanup
### Platforms, native host and lifecycle ownership
### Screenshots / videos / design comparison
### Tests run and logs (exact command / device / OS)
### Performance and accessibility effects
### Migration / deprecations / license notes
### Known blockers / intentionally unverified targets
```

## Non-negotiable engineering expectations

- Maintain stable public compatibility unless an explicit major migration is approved.
- No platform promises without device evidence; no silent capability downgrade when user intent requires a feature.
- UI semantics must work without relying on an animation or specific sensory modality.
- `kinetrell/core` is server-safe; browser GSAP/Lenis live behind client-only boundaries. Native uses Worklets/Reanimated.
- Native Rive/session/texture resources are owned and disposed. No permanent XR camera sessions when the tool is closed.
- No screenshots/stock footage masquerading as live perception.
- Tests must include rotation, fold/unfold, focus, low-memory/background, permissions and reduced motion.

## Publishing / attribution

Preserve original repo licenses, notices, author attribution and any third-party brand/asset notices (including the NeonBlade-inspired component work). Rebrand the derivative starter without representing NYC-Mon intellectual property as template content. The `viro-external` API playbook is a separate upstream modernization plan; do not quietly copy immature package APIs into the starter as if they were stable.
