# W3 gates (contract PR)

Run with `TURBO_FORCE=true` (0 of 9 turbo tasks cached in each run) on macOS, Node 24.22.3, pnpm 12.22.0, from a fresh clone of `main` at `4853ba0` with this branch's changes in the working tree. Each exit code below was read from its log. Script: the W2c gate script with paths changed (`/Volumes/QNX/work/atelier-w3-gates.sh`).

| Gate | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (9/9) | 0 |
| `pnpm lint` (9/9) | 0 |
| `pnpm test` (9/9) | 0 |
| `pnpm verify:routes` | 0 |
| web build (`next build`) | 0 |
| storybook build | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK |
| `docs/perf/scripts/check-budgets.py` | 0 |

Test counts: `@acme/theme` 530 tests, 529 pass, 0 fail, 1 skipped (the `scheme-scope.test.ts` check that reads a `next build` newer than `theme.css`; the gate script builds web after the tests). `@acme/app` 60 pass, `@acme/ui` 281 pass, `@acme/camera` 22 pass, `@acme/assets` 4 pass.

No native `xcodebuild`, Gradle, Kotlin unit tests or `swift test` were run: the PR changes no native source.

## W3c gates (web native controls)

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, from a fresh clone of `main` at `e79791c` with this branch's changes staged. Script: `/Volumes/QNX/work/atelier-w3c-gates.sh` (the W3 script with paths changed, plus the TabBar bundle check). Each exit code was read from its log.

| Gate | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (9/9) | 0 |
| `pnpm lint` (9/9) | 0 |
| `pnpm test` (9/9) | 0 |
| `pnpm verify:routes` | 0 |
| web build (`next build`) | 0 |
| storybook build | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK |
| `docs/perf/scripts/check-budgets.py` | 0 |

Test counts: storybook vitest 312 tests in 81 files, all pass (headless Chromium; includes the new `play` checks); `@acme/theme` 529 pass, 1 skipped (the same `scheme-scope.test.ts` skip as the contract PR); `@acme/ui` 281, `@acme/app` 60, `@acme/camera` 22, `@acme/assets` 4, all pass.

TabBar absence in the native bundles. The check greps every JS file of the `--no-bytecode` export for a class string only the drawn bar holds (`group min-h-14 flex-1 items-center justify-center rounded-none px-0.5`) and for the stub's message (`TabBar is web-only`):

| Bundle | Bar files | Stub files |
| --- | --- | --- |
| ios, tree-shaking on (shipping config) | 0 | 0 |
| android, tree-shaking on | 0 | 0 |
| ios, `EXPO_UNSTABLE_TREE_SHAKING=0` | 0 | 1 |
| android, `EXPO_UNSTABLE_TREE_SHAKING=0` | 0 | 1 |

With tree-shaking on, nothing renders TabBar on native, so neither module ships; that row alone would not show which file Metro picked. With tree-shaking off the `@acme/ui` index export survives, and the module in the bundle is the stub.
