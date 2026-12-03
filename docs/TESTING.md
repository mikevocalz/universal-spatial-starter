# Testing, release quality and design review

[Docs index](README.md) · [Platforms](PLATFORMS.md) · [Camera & XR](CAMERA_AND_XR.md) · [Release readiness](release/README.md)

> **Release rule:** Passing TypeScript is necessary, never sufficient. A platform is not certified until its native build and required hardware-dependent behaviors are validated. This documentation is a checklist, not a report claiming tests already ran.

## Commands

Root scripts in `package.json`:

| Command | What it runs |
| --- | --- |
| `pnpm test` | `turbo test`: every workspace's `test` script. `packages/spatial` and `packages/config` have none, and `apps/admin-vite`'s finds no test files yet |
| `pnpm --filter @acme/payload test` | Payload's unit tests, plus the Postgres integration tests when `ATELIER_TEST_DATABASE_URL` names a local database ending in `_test`. Without it they are skipped. They drop the `payload` schema first |
| `pnpm --filter @acme/auth test` | The auth client, the password policy and the Medusa commerce session |
| `pnpm --filter medusa test` | Medusa's unit specs, plus the HTTP integration suite (checkout, identity, the Payload sync, the merchant walkthrough) when `DB_HOST`, `DB_PORT`, `DB_USERNAME` and `DB_PASSWORD` reach a Postgres. It creates and drops a database per test file |
| `pnpm typecheck` | `turbo typecheck` |
| `pnpm lint` | `turbo lint` |
| `pnpm verify:routes` | `tooling/verify-routes.mjs`: the route files in `apps/mobile/app` and `apps/web/app` match the `live` entries in `packages/app/navigation/registry.ts` |
| `pnpm verify:rive` | `tooling/verify-rive-assets.mjs`: committed `.riv` files and `manifest.json` against `packages/assets/rive/contract.ts`. Needs no Rive CLI |
| `pnpm verify:nitro-pods` | `tooling/verify-nitro-pod-sources.mjs`: every Nitro V1 pod compiles each Apple source nitrogen generated |
| `pnpm check` | `turbo typecheck lint test && pnpm verify:routes && pnpm verify:rive` |

Run `pnpm check` before you push. It does not cover the native, Nitro pod or bundle-size gates below, and without the two database variables above it skips the Payload and Medusa integration tests.

CI (`.github/workflows/ci.yml`) runs five jobs on every pull request and on pushes to `main`:

- **`ci`**: with a `postgres:18` service. It fails on committed `.env` files, installs with `pnpm install --frozen-lockfile`, installs Playwright Chromium, then runs `pnpm --filter web --filter @acme/ui --filter @acme/theme --filter @acme/assets --filter @acme/app --filter @acme/payload test` (with `ATELIER_TEST_DATABASE_URL` pointing at the service), an Android `expo prebuild`, `pnpm spatial:verify-android`, `pnpm spatial:verify-typegpu`, `pnpm verify:routes`, `pnpm verify:rive`, `pnpm verify:nitro-pods` and `pnpm turbo build typecheck lint`, which builds, typechecks and lints every app, admin-vite and Medusa included.
- **`medusa`**: with a `postgres:18` service and no Redis (the first step checks that nothing answers on 6379). `pnpm --filter medusa typecheck`, `lint`, `test` (with the `DB_*` variables, so the integration suite runs), `test:infra` (two servers and a worker as real processes, killed and restarted: the nine checks in [ADR 0013](adr/0013-medusa-on-postgres-only.md#verification)) and `build`, then a real boot: `db:migrate`, `seed` twice (the second run must create nothing), `medusa develop`, a check that every seeded event went through the Postgres queue, and probes of `/health`, the admin at `/app` and the Store API's regions.
- **`swift-native-navigation`**: `swift test --package-path apps/mobile/modules/native-navigation`, the Apple rail's layout math, with no Xcode or simulator.
- **`bundle-size-native`**: for iOS and Android, `npx expo export` in Hermes bytecode and in minified JS, then `pnpm verify:pico-graph` on each platform's bundle.
- **`bundle-size`**: the web and Storybook production builds, then `docs/perf/scripts/check-budgets.py` against `docs/perf/budgets.json` and a search for the tree-shaking probe literals. See `docs/perf/BUNDLE-BASELINE.md`.

The `ci` job's test step does not run the `@acme/auth`, `@acme/camera`, `mobile`, `storybook` or `admin-vite` test scripts. `pnpm test` does. CI never touches a Neon branch. [`neon-preview.yml`](../.github/workflows/neon-preview.yml) gives each pull request its own migrated branch once it is configured ([Backend](BACKEND.md)).

## Core gates

| Gate | Required proof |
| --- | --- |
| TypeScript/API | Public exports typecheck; proposed examples compile; generated API docs have no broken symbols |
| Unit tests | Workspace/resolver rules, priorities, capability negotiation, size classes, hinge geometry, state-machine logic |
| Component | Storybook visual/interaction stories for controls, Rive states, inspector and SplitView layouts |
| Native | iOS + Android clean prebuild, build, launch, navigation, memory/session teardown |
| Web | Next.js 16.4 production build, cache behavior, RSC/SSR/hydration, routing, responsive a11y |
| XR | Real window creation and input on hardware; optional simulator results separately labeled |
| Sensing | Real authorized camera frames or real ARKit object anchor; permission grant/denial/revocation |
| A11y | VoiceOver/TalkBack/keyboard, focus, dynamic type, contrast, touch target, reduced motion |
| Performance | Frame time p50/p95/p99, memory before/after long sessions, camera inference and thermal impact |
| Security/licensing | No private NYC-Mon data/assets, no secret env vars, model/Rive/brand licenses listed |

## Lab screen acceptance matrix

The five starter labs:

1. **Showcase:** four demos discoverable; meaningful HTML/server shell on web; responsive editorial hero; reduced motion.
2. **Native Workspace:** selection list → details, inspector open/close; rail and RTL; navigation/back order; hinge safety and saved selection after fold; the Scan with Camera Lab action opens Camera Lab on native and is absent on web.
3. **Hybrid:** native side UI changes center Rive state machine; center event changes native inspector; no duplicate authoritative state; invalid artboard visibly errors.
4. **Game:** real playable 30-second loop with score, pause/resume, replay; touch/keyboard/controller as applicable; stage remains mounted through side-panel relocation.
5. **Immersive:** Viro/Three central renderer when available, with appropriate app-window behavior on non-headset devices; honest capability report, real input mapping and correct native resource teardown.

**Camera Lab is not a route:** the Scan with Camera Lab action on `/native` opens a full-screen modal; real detector recognizes an actual object; draws *only actual inference results* and emits source-specific typed output. For visionOS, physically trained keyboard target must produce an `ObjectAnchor`; no simulated camera feed. Missing permissions produce actionable, honest error UI.

## Negative tests that must be present

- Invalid Rive source/artboard/state machine; Rive controller disposed while a callback is in flight.
- Meta only supports fewer promoted windows than requested, content falls inline per priority, never disappears silently.
- Fold during active game; inspector reopen; multitasking/resizing; RTL and large text.
- Camera permission denied or revoked; no camera; OS camera busy; lost foreground; inference overload.
- XR device without required real sensing capability; no demo feed or 'pretend pass' can satisfy a hard capability requirement.
- 30-second game session paused in background does not score ghost points.
- Next.js cached public content does not leak private/session-specific data between users.

## Performance methodology

- Record release-mode hardware tests, OS/driver, native dependency hashes and device refresh rates.
- Observe input-to-visible-response for press, rail/inspector interactions and camera detection.
- Record CPU/GPU/heap/texture memory across repeated `open → interact → close` cycles.
- Benchmark Kinetrell target scenes (20, 100, 300 nodes), long scroll, dynamic gesture interruption and reduced-motion settling.
- Report raw numbers and failing cases, not unsupported blanket “60fps everywhere” claims.
- Use TraceSift/Perfetto/native profilers where supported; compare before/after for refactors.

## Documentation & PR review gate

Require: problem statement, API-design sketch and examples, platform owner, user-visible screenshots, tests and reproducible commands, before/after performance evidence where relevant, correct changelog and migration/deprecation plan. Reject `as never`, untyped event bags, unowned subscription lifecycles, dangling Promise state, broad public breaking changes, untracked shader/renderer allocations, fake XR camera sources, and decorative screenshots standing in for functional tests.

## Manual verification checklist

- [ ] Works with system reduced-motion on and off.
- [ ] Native focus order and logical navigation are preserved on every live route (19 on mobile, 22 on web).
- [ ] The Scan with Camera Lab action is tappable, labeled and safe-area correct.
- [ ] Real sensing starts only with permission and stops on exit.
- [ ] Main stage remains stable during rail/inspector/window changes.
- [ ] Clean install, reproducible lockfile, no hidden peer warning suppression.
- [ ] Web server produces meaningful HTML before hydration.
- [ ] Third-party attributions include source IP/NeonBlade ports/model assets where used.
- [ ] Device verification report clearly labels tested vs unverified targets.
- [ ] Sign-up, sign-in, the guest bag merge and the admin's staff sign-in work against a migrated database, on web and native.
- [ ] A product created in Medusa Admin reaches Payload, and its price and stock panel and the Medusa product widget agree ([merchant guide](MERCHANT-GUIDE.md)).

Reference: [Margelo API Design](https://github.com/margelo/react-native-skills/tree/main/skills/api-design) · [Kinetrell performance guide](https://github.com/mikevocalz/Kinetrell/blob/main/docs/performance.md).
