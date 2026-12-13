# Patches

pnpm applies each file here at install time, through `patchedDependencies` in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). The key is the exact package version, so a version bump silently stops applying the patch. When you bump a patched package, check whether upstream fixed the problem. If not, re-create the patch for the new version with `pnpm patch <package>@<version>` and `pnpm patch-commit`, then rename the key in `pnpm-workspace.yaml`.

| Patch | Target | What it changes | Why | Drop it when |
| --- | --- | --- | --- | --- |
| [`@better-auth__core@1.7.30.patch`](@better-auth__core@1.7.30.patch) | `@better-auth/core` 1.7.30 | `isAPIError` in `dist/utils/is-api-error.mjs` matches the name `"APIError"` only when the error also has a numeric `statusCode` | Payload's `APIError` has the same name but a numeric `status` and no `statusCode`. When one escapes the Payload adapter during sign-up, Better Auth treats it as its own and answers `200` with an empty body, and no account exists | Upstream `isAPIError` checks `statusCode` alongside the name. Drop it together with the `better-call` patch, then run the tests named below |
| [`better-call@1.4.9.patch`](better-call@1.4.9.patch) | `better-call` 1.4.9 | The same `statusCode` check in `isAPIError`, in `dist/utils.cjs` and `dist/utils.mjs` | The same name collision on a different path: an endpoint that throws a Payload `APIError` (for example `POST /payload-api/auth/update-user`) answers `200` with an empty body and saves nothing | Upstream `better-call` checks `statusCode` alongside the name. The catalog pins `better-call` to 1.4.9 so a different resolved version cannot skip this patch; unpin it at the same time |
| [`@medusajs__js-sdk@2.23.2.patch`](@medusajs__js-sdk@2.23.2.patch) | `@medusajs/js-sdk` 2.23.2 | Adds `./dist/esm/client.js` and `./dist/esm/store/index.js` to the package's `exports` map | `packages/commerce/storefront/client.ts` builds the storefront client from `Client` and `Store`. `new Medusa()` also constructs the admin and auth clients, which the app never calls and Metro cannot tree-shake, and that cost about 318 KB of Hermes bytecode | Upstream exports `Client` and `Store` as subpaths, or tree-shakes the admin client out of `new Medusa()` |
| [`@rive-app__react-native@0.5.20-nitro-v1.0.patch`](@rive-app__react-native@0.5.20-nitro-v1.0.patch) | `@rive-app/react-native` 0.5.20-nitro-v1.0 (the Nitro V1 port, pinned to a commit in `pnpm-workspace.yaml`) | Replaces the discovery-only `RNRive.podspec` with one that compiles the `Package.swift` sources through a shared `nitro_v1_cocoapods.rb`, depends on `RiveRuntime` 6.31.0 (override with `RIVE_RUNTIME_IOS_VERSION`; `USE_RIVE_LEGACY=1` picks the legacy backend), and ships the helper in `package.json` `files` | Nitro V1 libraries build Apple targets through `Package.swift` only. Expo builds iOS with CocoaPods, which rejects an empty podspec | The port's release branch ships the podspec and `nitro_v1_cocoapods.rb` |
| [`react-native-fast-tflite@3.0.1-nitro-v1.0.patch`](react-native-fast-tflite@3.0.1-nitro-v1.0.patch) | `react-native-fast-tflite` 3.0.1-nitro-v1.0 (the Nitro V1 port, pinned to a commit) | Adds `nitro_v1_cocoapods.rb`, a podspec that compiles the `Package.swift` sources with it, and the helper in `package.json` `files` | Same as the Rive row: CocoaPods needs a pod that compiles the sources | The port's release branch ships the podspec and `nitro_v1_cocoapods.rb` |
| [`react-native-nitro-modules@1.0.0-nightly.141.gd8c0fd3b1c0d.patch`](react-native-nitro-modules@1.0.0-nightly.141.gd8c0fd3b1c0d.patch) | `react-native-nitro-modules` 1.0.0-nightly.141.gd8c0fd3b1c0d | Two podspecs: a `NitroModules.podspec` that mirrors the `Package.swift` targets in one pod; `apple/cocoapods/SimdUTF.podspec`, a CocoaPods build of `margelo/simdutf-swift`, which `apps/mobile/plugins/withNitroV1Pods.js` adds to the Podfile | Expo builds through CocoaPods. Nightly 141 already handles optional React props upstream | Native modules ship equivalent podspecs |
| [`expo-modules-autolinking@59.0.1.patch`](expo-modules-autolinking@59.0.1.patch) | `expo-modules-autolinking` SDK 59 canary | Raises the Swift macros `scanPackages` timeout from a hard-coded 5000 ms to 30000 ms, in `build/` and `src/platforms/apple/moduleScanner`. `EXPO_MODULES_SCAN_TIMEOUT_MS` overrides it | On a loaded machine, or with parallel native builds, the scan takes longer than 5 seconds. A timeout drops every `@ExpoModule` class and the iOS build fails | Upstream raises the default or makes the timeout configurable |
| [`react-native-graph@1.4.0.patch`](react-native-graph@1.4.0.patch) | `react-native-graph` 1.4.0 | `AnimatedLineGraph` and `CreateGraphPath` build paths with `Skia.PathBuilder` and call `build()` or `detach()`, instead of mutating `Skia.Path.Make()` | Skia v3 (`react-native-skia` 3.14.0) makes `SkPath` immutable, so the 1.4.0 code cannot draw | `react-native-graph` releases a version built for Skia v3 |
| [`react-native-skia@3.14.0.patch`](react-native-skia@3.14.0.patch) | `react-native-skia` 3.14.0 (also installed as `@shopify/react-native-skia`) | `SkiaView.web` sets `pictureRef.current = null` in its unmount cleanup | The `<Canvas>` that set the picture deletes it when it unmounts. Under a hidden React `<Activity>` the view keeps its state, so on reveal it painted a picture that was already deleted | Upstream clears the picture in `SkiaView.web`'s unmount cleanup |

## How the two auth patches are tested

Both patches fix the same bug on different paths, so neither covers the other:

| Patches applied | `POST /sign-up/email` | `POST /update-user` |
| --- | --- | --- |
| none | `200`, empty body, no account | `200`, empty body, nothing saved |
| `better-call` only | `200` | `200` |
| `@better-auth/core` only | `422` | `200` |
| both | `422` ("Failed to create user") | `500` |

The regression tests fail when either patch is removed:

- `packages/payload/src/__tests__/patches.test.ts`: "renders a Payload APIError thrown by an endpoint as a real 500" (`better-call`) and "does not take a Payload APIError for its own" (`@better-auth/core`). Each sits beside a test that real `better-call` and Better Auth errors still render with their own status.
- `packages/payload/src/__tests__/integration.test.ts`: "answers sign-up with an error" and "answers update-user with 500", end to end through a test-only `users` `beforeChange` hook.

pnpm patches every installed copy of `better-call` 1.4.9, because the key is the version. A peer variant (a second zod version, for example) adds a second directory under `node_modules/.pnpm/better-call@1.4.9*`. If you test by editing `node_modules` by hand, edit the copy `better-auth` resolves, or the result is wrong.

`@delmaredigital/payload-better-auth` still rethrows Payload errors raw from every adapter method. Once both patches are gone, sign-up and update-user answer `200` again unless the adapter wraps those errors, so confirm the integration tests still pass before you drop either.

The native `GET /payload-api/users/me` crash on a Better Auth bearer token is fixed without a patch: `auth.jwtOrder: ['cookie']` in `packages/payload/src/payload.config.ts` ([Auth contract](../docs/AUTH-CONTRACT.md#sessions)).
