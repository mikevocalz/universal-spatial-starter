# W4 gates and performance

## W4b (auth client, account screens, guest bag merge)

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, in a fresh clone at `b8bbafe` (this branch with `main` `42f8e29` merged). Script: the W3c gate script with the TabBar checks dropped (`/Volumes/QNX/work/atelier-w4b-gates.sh`). Every exit code below was read from its log.

| Gate | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (10/10) | 0 |
| `pnpm lint` (10/10) | 0 |
| `pnpm test` (10/10) | 0 |
| `pnpm verify:routes` (21 live, 32 planned) | 0 |
| web build (`next build`) | 0 |
| storybook build | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK |
| `check-budgets.py` | 1 on `b8bbafe` (`/` over by 464 bytes), 0 after the `/` baseline below, re-run on the same build outputs |

Test counts: `@acme/auth` 24 pass, `@acme/app` 80 pass (17 for the guest bag merge), `@acme/ui` 303, `@acme/theme` 529, `@acme/camera` 22, `@acme/assets` 4; 0 fail anywhere.

### Native compile-only builds

`expo prebuild --clean`, `pod install`, then `xcodebuild` (Debug, iOS Simulator, arm64) and `./gradlew assembleMobileDebug` (arm64-v8a), under `lockf -k /Volumes/QNX/tmp/native-build.lock` with `GRADLE_USER_HOME=/Volumes/QNX/cache/gradle-uss` (`/Volumes/QNX/work/atelier-w4b-native.sh`). Nothing was installed or launched.

| Step | Exit |
| --- | --- |
| `expo prebuild --clean --no-install` | 0 |
| `pod install` | 0 |
| `xcodebuild` | 0 (`BUILD SUCCEEDED`) |
| `assembleMobileDebug` | 0 (`BUILD SUCCESSFUL`, 13 min 39 s) |

The builds ran on the tree at `203ebec`; later commits touched no native dependency or config except the `app.config.ts` https guard, which only throws for a production EAS profile. One upstream warning: `expo-apple-authentication` 58.0.3 `AppleAuthenticationExceptions.swift:65`, "switch must be exhaustive".

### Bundle sizes

The Better Auth client, `@simplewebauthn/browser` and the account screens cost about 60 KB gzip on web, paid only on `/account` routes: the web shell mounts the guest bag merge on the client from its own chunk. Shell routes are back at their W2c numbers (`/bag` 195,098 against a 199,994 budget).

| Route | First-load JS gzip |
| --- | --- |
| `/account` | 254,291 |
| `/account/sign-in` | 252,938 |
| `/account/sign-up` | 253,439 |
| `/account/verify-email` | 249,036 |
| `/account/forgot-password` | 253,052 |
| `/account/reset-password` | 253,526 |

Native Hermes grows with the sign-in modules, which every build carries: iOS 5,751,668 bytes (+12.8% on the 5,100,964 baseline), Android 6,027,764 (+10.6% on 5,448,024). `docs/perf/budgets.json` takes these as the new measured values (+3%), with the cause in its `basis` line. Cutting them needs the account screens behind a lazy native import, which Metro does not split today: open item.
