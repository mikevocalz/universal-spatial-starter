# Getting started

From a fresh clone to the web app in a browser and the native app on a simulator or headset. Nothing here needs an API key. The storefront needs no database; the backend at `/payload-api` needs a local Postgres, covered at the end.

## 1. Install the tools

| Tool | Version | Why |
| --- | --- | --- |
| [Node.js](https://nodejs.org/) | 24.22.3 (pinned in [`.nvmrc`](../.nvmrc)) | `.npmrc` sets `engine-strict=true`, so any other version fails `pnpm install` |
| [pnpm](https://pnpm.io/) | 12.22.0, through [Corepack](https://nodejs.org/api/corepack.html) | Pinned in `packageManager`; see [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md) |
| [Xcode](https://developer.apple.com/xcode/) | Current release, with a simulator | iPhone and iPad builds (macOS only) |
| [Android Studio](https://developer.android.com/studio) | Current release, with an emulator and `ANDROID_HOME` set | Android phones, tablets, foldables, Quest and PICO |

You only need the native tools for the platforms you build. The web app and Storybook need Node and pnpm alone.

## 2. Clone and install

```bash
git clone https://github.com/mikevocalz/universal-spatial-starter.git
cd universal-spatial-starter
nvm use            # or: fnm use, volta install node@24.22.3
corepack enable    # gives you pnpm 12.22.0
pnpm install
```

`pnpm install` also runs `postinstall`, which copies the Viro, Skia and Rive web runtimes into each app's `public/` folder. It needs network access to GitHub, because a few Nitro forks and Kinetrell install from GitHub.

## 3. Check the setup

```bash
pnpm doctor
```

It checks Node, pnpm, the install and the vendored Viro fork, lists the env files it would load, and reports whether Xcode, the Android SDK and `adb` are available. Fix any `FAIL` line before you go on; [Troubleshooting](TROUBLESHOOTING.md) has the usual causes.

## 4. Environment (optional)

```bash
pnpm env:init      # creates .env.local from .env.example
```

Every variable is optional for local work. Set `PICO_APP_ID` before you install a PICO build, and the ReactVision keys if you use Viro rooms. The Payload and Better Auth variables matter only when you use the backend. See [Environments](ENVIRONMENT.md).

## 5. Run the web app

```bash
pnpm dev:web
```

Open http://localhost:3000. In development the Starter labs (Showcase, Native, Hybrid, Game, Immersive) are in the drawer next to the ATELIER screens.

## 6. Run the native app

The app uses native modules (VisionCamera, Rive, Viro, Skia and local Expo modules), so it runs as a [development build](https://docs.expo.dev/develop/development-builds/introduction/), not in Expo Go. The first build compiles native code and takes a while; later JavaScript changes reload instantly.

```bash
pnpm ios             # builds and opens the iOS simulator
pnpm android         # builds and installs on an emulator or a plugged-in device
```

Once a build is installed, start Metro alone with `pnpm dev:mobile`. Make a new build only when you add or change a native dependency.

### Headsets

Quest and PICO are build variants of the Android app. Connect the headset with USB debugging on, check it shows in `adb devices`, then:

```bash
pnpm android:quest   # Meta Quest, questDebug variant
pnpm android:pico    # PICO, picoDebug variant (needs PICO_APP_ID in .env.local)
```

Meta's and PICO's developer-mode setup: https://developers.meta.com/horizon/documentation/native/android/mobile-device-setup/ and https://developer.picoxr.com/document/

## 7. Storybook

```bash
pnpm dev:storybook   # http://localhost:6006
```

Stories live next to the components in `packages/ui`.

## 8. Check your work

```bash
pnpm check
```

It runs typecheck, lint and tests across the workspace, then the route and Rive guards. CI runs the same gates plus the production builds, so a green `pnpm check` means CI is unlikely to surprise you. The full list is in [Testing](TESTING.md).

## 9. Run the backend (optional)

The storefront never calls it yet, so skip this until you work on sign-in or the API. With Docker:

```bash
docker run -d --name atelier-pg -p 5432:5432 \
  -e POSTGRES_USER=user -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=starter postgres:18
pnpm env:init        # .env.local already points DATABASE_URL at this container
pnpm db:migrate
pnpm dev:web         # API at http://localhost:3000/payload-api
```

[Backend](BACKEND.md) covers sign-up, making an admin, and Neon for staging and production.

## Next

- [Monorepo map](MONOREPO.md): what each package owns and where new code goes.
- [Commands](COMMANDS.md): every script.
- [Customizing](CUSTOMIZING.md): make the starter your product.

[Back to the docs index](README.md)
