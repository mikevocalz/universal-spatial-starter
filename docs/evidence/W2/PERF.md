# W2 navigation: gates and sizes

## W2c (#52), final run

`/Volumes/QNX/work/atelier-w2c-gates.sh all` with `TURBO_FORCE=true` on `cd05796` (W2c after merging W2a `1e05e5f` and W2b `3c93345`), macOS, 2026-11-29. Turbo reported 0 of 9 tasks cached for typecheck, lint and test. Log: `/Volumes/QNX/work/atelier-w2c-logs/gates-run6.txt` (local machine).

| Gate | Exit | Notes |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | |
| `pnpm typecheck` | 0 | 9/9 tasks, 0 cached |
| `pnpm lint` | 0 | 9/9 tasks, 0 cached |
| `pnpm test` | 0 | 9/9 tasks, 0 cached; 0 failures (`@acme/app` 60, `@acme/ui` 281, `@acme/theme` 380, `@acme/camera` 22, `@acme/assets` 4) |
| `pnpm verify:routes` | 0 | |
| web build (`next build`) | 0 | |
| storybook build | 0 | |
| `expo export --platform ios`, Hermes and JS | 0, 0 | iOS bundle holds the W2b `NativeNavigation` views and no `AtelierNavigation` |
| `expo export --platform android`, Hermes and JS | 0, 0 | Android bundle holds the W2a `AtelierNavigation` views |
| `verify:pico-graph` ios, android | OK, OK | |
| `check-budgets.py` | 0 | No route falls back to the median budget |

No `xcodebuild`, Gradle build, `swift test` or JUnit run was made for W2c.

### Sizes against the budgets

| Target | Measured | Budget | Headroom |
| --- | ---: | ---: | ---: |
| web `/` | 238,563 | 239,004 | 441 |
| web `/_not-found` | 135,451 | 139,514 | 4,063 |
| web `/game` | 309,892 | 315,720 | 5,828 |
| web `/hybrid` | 378,562 | 402,928 | 24,366 |
| web `/immersive` | 234,992 | 238,520 | 3,528 |
| web `/native` | 219,438 | 222,372 | 2,934 |
| web `/shop` | 188,196 | 193,817 | 5,621 |
| web `/spaces` | 188,189 | 193,809 | 5,620 |
| web `/showroom` | 188,163 | 193,783 | 5,620 |
| web `/inbox` | 188,168 | 193,788 | 5,620 |
| web `/account` | 188,171 | 193,791 | 5,620 |
| web `/search` | 188,163 | 193,783 | 5,620 |
| web `/bag` | 194,193 | 199,994 | 5,801 |
| web `/notifications` | 188,142 | 193,761 | 5,619 |
| iOS Hermes `.hbc` | 5,179,924 | 5,253,992 | 74,068 |
| Android Hermes `.hbc` | 5,448,076 | 5,611,464 | 163,388 |
| Storybook JS gzip | 2,842,845 | 2,872,753 | 29,908 |

Web figures are first-load client JS, gzip level 9 summed per chunk. The three `/labs/directions/*` routes also passed.

### Budget changes in W2c

- Eight shell routes (`/shop` … `/notifications`) gained budgets, measured on this branch plus 3% (the file's rule). Before, they were checked against the median route budget.
- Android Hermes was re-measured at 5,448,024 bytes after merging W2a and budgeted at +3%. W2a's host JS first enters the Android bundle through the W2c shell, which put the old budget (5,437,349, from main `5faf3db`) 10,675 bytes short.

### What the first W2c run caught

Against `origin/main` (`1f72d60`) built on the same machine, the first W2c run had `/game`, `/native` and `/immersive` about 51 KB gzip over main each: the shell layout imported `KineticDrawer`, which brings Kinetrell and GSAP, routes that never loaded them before. The drawer is now a lazy chunk preloaded at browser idle. The same run had Android Hermes over budget, in part because the header badge imported `storefront/parts.tsx` and with it `Photo`, `expo-image` and the seed swatches; the bag hooks moved to `storefront/bag-count.ts`. After both changes every existing web route is within 0.5 KB of main.

## W2a (#51), from its PR body

Run on `f0b6714` (main `1f72d60` merged at `11b1daf`), macOS. `be3cf61` changed only `RailContent.kt` and had the module compile and JUnit rerun, both exit 0, 13 tests, 0 failures.

| Check | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (9/9) | 0 |
| `pnpm lint` (9/9) | 0 |
| `pnpm test` (9/9; `@acme/app` 42/42) | 0 |
| `npx expo export --platform android` (3871 modules, 6.5 MB hbc) | 0 |
| `npx expo prebuild --platform android --clean --no-install` | 0 |
| `./gradlew :atelier-navigation:compileDebugKotlin :atelier-navigation:testDebugUnitTest` (13 tests, 0 failures) | 0 |
| `./gradlew assembleMobileDebug` | 0 |

The host was not imported anywhere in #51, so its own Android bundle did not contain it.

## W2b (#50), from its PR body

Run with Xcode and the iOS 27.1 SDK.

| Command | Commit | Exit |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | `f78657f` | 0 |
| `pnpm turbo run typecheck --force` (9/9, 0 cached) | `f78657f` | 0 |
| `pnpm turbo run lint --force` (9/9, 0 cached) | `f78657f` | 0 |
| `pnpm turbo run test --force` (9/9, 0 cached; `@acme/app` 50 pass) | `f78657f` | 0 |
| `swift test` in `apps/mobile/modules/native-navigation` (40 tests) | `f78657f` | 0 |
| `npx expo export --platform ios` | `f78657f` | 0 |
| `pod install` | `53b882e` | 0 |
| `xcodebuild -sdk iphonesimulator -configuration Debug build` | `53b882e` | 0 |

The simulator build was not rerun after #50 merged W2a.

## #49 (contract), from its PR body

`tsc --noEmit` and `eslint navigation/` in `packages/app`, both exit 0.

## Not measured

Startup time, frame times during the drawer animation, and web vitals for the shell routes were not measured in W2. Those need devices or a Lighthouse run and are NOT VERIFIED.
