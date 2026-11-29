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
