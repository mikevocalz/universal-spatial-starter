# W4a gates

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, in a fresh clone at `/Volumes/QNX/work/atelier-w4a`, at `58cb2f8` (better-auth 1.7.29, after merging `main` at `42f8e29`). Script: `/Volumes/QNX/work/atelier-w4a-gates.sh`, the W3c gate script with its TabBar checks removed and two checks added (the Payload integration suite against the local Postgres, and a search of the built client chunks for server-only names). Each exit code was read from its log.

| Gate | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (10/10) | 0 |
| `pnpm lint` (10/10) | 0 |
| `pnpm test` (10/10; Payload's integration suite skips here, no database variable) | 0 |
| `pnpm verify:routes` | 0 |
| Payload integration suite on Postgres 18 | 1, see below |
| web build (`next build`) | 0 |
| client chunks naming `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `BUNNY_STORAGE_PASSWORD` or a `postgres://` URL | 0 files |
| storybook build | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK |
| bundle budgets | 1, see below |

**Integration suite, exit 1.** `58cb2f8` had dropped the better-call patch on the strength of a red-green run that had edited the wrong one of two installed `better-call` copies (`PATCHES.md`). The suite's "answers update-user with 500" failed (`200 !== 500`), which is the regression test doing its job. The patch is restored in the next commit; the full `@acme/payload` suite then passed against Postgres: 130 tests, 0 failed, 0 skipped (`/Volumes/QNX/work/atelier-w4a-logs/payload-all.log`).

**Budgets, exit 1, then re-measured.** `web /` first-load JS gzip measured 239,040 bytes against a budget of 239,004, locally and in CI's Linux `bundle-size` job on `95328ca`; `main` (`42f8e29`, run `46279839441`) measured 238,591. The whole +449 bytes is one chunk, Turbopack's shared runtime (`turbopack-*.js`, 3,905 to 4,354 bytes gzip). Two local builds isolated it: removing `serverExternalPackages` left the runtime at 4,382 bytes; removing the `app/payload-api` route handler brought it to 3,936. The route's dynamic import of an ESM server package makes Turbopack add its async-module and chunk-loader helpers to the runtime every route loads. No Payload code reaches a client chunk (the secret-name search found 0 files). The `/` budget is re-measured per the budgets rule (measured + 3%): `measured.web["/"]` 239,040, budget 246,211, recorded in `docs/perf/budgets.json` `basis`. Every other route stayed under its budget.

Not run: native Gradle or Xcode builds, any simulator or device (`DEVICES.md`), Lighthouse.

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

### After merging W4a (`main` `b1dc3e4`)

The first gate run on the merge (`2256b9c`) failed the web build: `/account` prerender threw "Cannot read properties of null (reading 'useRef')" in `useSession`. W4a lists `better-auth` in `serverExternalPackages`, so during the server render its React hook ran against a different React copy. `useSession` now returns "pending" on the server and reads the session in the browser. The gate results for the final head are in the PR body.

### Client against the real server

A one-off test, not committed: `@acme/auth`'s native client (memory token store, `Origin: spatialstarter://`) and `mergeGuestBag` with `fetch` routed in-process to W4a's `handlePayloadRequest`, on a throwaway local Postgres 18 (`initdb` in `/Volumes/QNX/tmp`, deleted afterwards), migrated with W4a's migrations. It passed (1 test, 0 fail): sign-up; wrong password answers `INVALID_EMAIL_OR_PASSWORD`; sign-in stores `set-auth-token`; `listPasskeys` succeeds on the bearer; the first merge returns the two lines as the account bag; a second merge of one sofa makes its quantity 2; sign-out clears the token, after which `listPasskeys` fails and the merge answers 401.

NOT VERIFIED against the real server: the web cookie flow in a browser, email verification and reset mail (no Resend configured), passkeys, Apple and Google.
