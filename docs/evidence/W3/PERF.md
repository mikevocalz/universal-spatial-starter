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

## W3a gates (Android Compose controls)

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, from a fresh clone at `4c34b24` (this branch on `main` `e79791c`). Script: the W3 gate script with this clone's paths (`/Volumes/QNX/work/atelier-w3a-gates.sh`). The Android build ran under `lockf -k /Volumes/QNX/tmp/native-build.lock` (`/Volumes/QNX/work/atelier-w3a-native.sh`). Each exit code below was read from its log.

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
| `expo prebuild --platform android --clean --no-install` | 0 |
| `./gradlew assembleMobileDebug -PreactNativeArchitectures=arm64-v8a` | 0 (27 min 56 s) |

Test counts: `@acme/ui` 288 pass (281 before, plus 7 in `material-theme.test.ts`), `@acme/theme` 528 tests, 527 pass, 1 skipped (the `scheme-scope.test.ts` check that needs a `next build` newer than `theme.css`), `@acme/app` 60 pass, `@acme/camera` 22 pass, `@acme/assets` 4 pass, 0 fail.

Bundle sizes: android Hermes 5,373,172 bytes against a 5,611,464 budget; ios Hermes 5,179,924 against 5,253,992 (the forks are Android-only, and the iOS bundle check found no Android literal). Web routes and Storybook are within budget; the full table is in the gate log `budgets-report.md`.

The Gradle build compiles the `@expo/ui` Compose views these forks call into, but it runs no Kotlin unit tests and launches nothing. No frame timing or memory was measured: that needs a device (`DEVICES.md`). One cost to watch there: every kit control on Android is its own Compose `Host`, so a screen with many switches or checkboxes creates one Compose view per control.

Review fixes (`BottomSheet.android.tsx` close/reopen race, `MaterialHost` scheme from Uniwind): `pnpm typecheck`, `lint` and `test` (9/9 each, `TURBO_FORCE=true`) exited 0, and `expo export --platform android` (Hermes) exited 0. Only two Android forks changed, so the web, Storybook, iOS export and Gradle gates above were not rerun; CI reruns its jobs on the push.
