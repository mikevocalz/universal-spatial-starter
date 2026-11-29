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

## W3b (Apple controls)

Run with `TURBO_FORCE=true` (0 of 9 turbo tasks cached for typecheck, lint and test) on macOS, Node 24.22.3, pnpm 12.22.0, from a fresh clone of `main` at `e79791c` with this branch committed (`6fd8321`). Each exit code below was read from its log. Scripts: `/Volumes/QNX/work/atelier-w3b-gates.sh` (the W3 gate script with paths changed) and `/Volumes/QNX/work/atelier-w3b-native.sh`; the native steps ran under `lockf -k /Volumes/QNX/tmp/native-build.lock`.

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
| `swift test` in `apps/mobile/modules/native-navigation` (40 tests) | 0 |
| `expo prebuild --platform ios --no-install` | 0 |
| `pod install` | 0 |
| `xcodebuild -sdk iphonesimulator build`, compile only, Debug, arm64 | 0 (`BUILD SUCCEEDED`) |

Test counts: `@acme/ui` 295 pass at `6fd8321` (281 before; 14 new in `dialog-actions.test.ts`, `year-picker-model.test.ts`, `progress/native-progress.test.ts`), `@acme/app` 62 pass (60 before; the rail tint tests), `@acme/theme` 528 tests, 527 pass, 1 skipped (the `scheme-scope.test.ts` check that needs a `next build` newer than `theme.css`), `@acme/camera` 22, `@acme/assets` 4. No failures.

Bundles (`check-budgets.py` report): iOS Hermes 5,099,340 bytes against a 5,253,992 budget; Android Hermes 5,449,680 against 5,611,464; every web route and Storybook within budget. The iOS JS export holds the segmented `Picker` style and the rail `tint`; the progress forks are absent from it because no app screen renders the progress components yet (stories only, `INVENTORY.md`).

Not run: any simulator or device launch, Android Gradle or Kotlin builds (this lane changes no Android source; `KitHost.tsx` is the plain Host there).

After the PR review fixes (`BottomSheet.ios.tsx`, the YearGrid decade step), rerun on the new commit with `TURBO_FORCE=true` (0 of 9 cached each): `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` 0 (`@acme/ui` 296 pass, `@acme/app` 62 pass), `expo export --platform ios` 0. The full gate script and `xcodebuild` were not rerun for this commit: it adds no Swift and changes no dependency. CI on #55 reruns its jobs.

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

After merging W3a (#56) and W3b (#55): the same script on the merged tree (main at `27e93e2`), `TURBO_FORCE=true`. Exit 0 for frozen install, typecheck (9/9), lint (9/9), test (9/9), verify:routes, web build, storybook build, both `expo export` platforms in Hermes, JS and tree-shaking-off, and budgets; pico-graph OK on both. TabBar: 0 bar files on either platform, 1 stub file each with tree-shaking off. Tests: storybook vitest 312/312, `@acme/ui` 303, `@acme/app` 62, `@acme/theme` 529 pass and 1 skipped, `@acme/camera` 22, `@acme/assets` 4. The first run on the merged tree failed lint (`prefer-source-imports` on the forks' `./Dialog.tsx` import, see `REVIEW.md`); this run is after the fix.

## W3 follow-ups (Panel night scheme, DataTable checkbox)

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, from a fresh clone of `main` at `c76f661`. Script: `/Volumes/QNX/work/atelier-w3f-gates.sh` (the W3c script with paths changed). Each exit code was read from its log. Two full runs: one on the first commit (`60e825d`), one on the review fixes (`7baa25a`).

| Gate | `60e825d` | `7baa25a` |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | 0 |
| `pnpm typecheck` (9/9) | 0 | 0 |
| `pnpm lint` (9/9) | 0 | 0 |
| `pnpm test` | 0 (9/9) | 1, then 0 and 0 on two reruns (see below) |
| `pnpm verify:routes` | 0 | 0 |
| web build (`next build`) | 0 | 0 |
| storybook build | 0 | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK | OK, OK |
| TabBar bar files (shaking on / off), ios and android | 0 / 0 each | 0 / 0 each |
| TabBar stub files with tree-shaking off, ios and android | 1, 1 | 1, 1 |
| `docs/perf/scripts/check-budgets.py` | 0 | 0 |

The failed `pnpm test` on `7baa25a` was `@acme/theme`'s `page-tokens.test.ts` ("theme.css emits the page motion and layout vars", `duration utility xs`). `turbo test` runs `^build` for the other packages, which includes `@acme/theme#build`; `build-css.mjs` rewrites `theme.css` with `writeFileSync` while `@acme/theme#test` can be reading it, so the test can see a truncated file. Neither commit touches `packages/theme`. Two `TURBO_FORCE=true pnpm test` reruns on `7baa25a` exited 0 (9/9). The race is not fixed here.

Test counts (rerun on `7baa25a`): storybook vitest 312/312 (headless Chromium; the `Selection` and `Checkbox` `States` stories carry the new `play` checks), `@acme/ui` 303, `@acme/app` 62, `@acme/theme` 529 pass and 1 skipped (the `scheme-scope.test.ts` skip), `@acme/camera` 22, `@acme/assets` 4.

No Gradle or Xcode build was run for this PR; the native code paths are TypeScript only and are covered by typecheck and the two `expo export` bundles.
