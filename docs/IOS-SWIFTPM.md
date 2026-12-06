# Expo SDK 58 / SwiftPM migration

This is an experimental opt-in lane; CocoaPods remains the default until the native graph and billing flow pass. The opt-in is `ATELIER_IOS_SPM=1`. Do not add it to production EAS profiles before validating them.

## First gate

Use a disposable macOS checkout with Xcode 27:

```sh
pnpm install --frozen-lockfile
ATELIER_IOS_SPM=1 bash tooling/verify-ios-swiftpm.sh
```

The script rejects Linux, rejects accidental use without the opt-in, refuses to remove an existing native directory unless explicitly allowed, runs clean Expo prebuild with installation, requires React Native's SwiftPM marker, resolves the package graph, and compiles for the iOS simulator with signing disabled. GitHub Actions uses the Xcode 27 runner. A failed stage must fail the job; the marker alone is not a passing native build.

## Verified dependency inventory

The first full Expo prebuild ([Actions run 46654231144](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46654231144)) stopped before Xcode dependency resolution. React Native detected ten incompatible native packages. Do not work around this by removing their iOS autolinks: that would produce incomplete navigation, authentication, payments, and calling.

| Package | Change in this branch |
| --- | --- |
| Gesture Handler 3.3.0 | Backport [upstream SwiftPM support](https://github.com/software-mansion/react-native-gesture-handler/pull/4510) without changing the Expo pin. |
| SVG 15.16.0 | Backport upstream [manifest](https://github.com/software-mansion/react-native-svg/pull/3098) and [Metal filter resources](https://github.com/software-mansion/react-native-svg/pull/3099); retain the shipped Metal filters. |
| Keyboard Controller 1.22.7 | Backport the [Swift/ObjC target split](https://github.com/kirillzyusko/react-native-keyboard-controller/commit/3430e6049bee42c477e57e27fddb78c17f0e9c3f) and prerequisite removal of unused legacy keyboard hooks. |
| Sentry 8.28.1 | Backport [upstream SwiftPM support](https://github.com/getsentry/sentry-react-native/pull/6784) without changing the Expo pin or the Sentry Cocoa 9.29.3 binary version/integrity. Replay trace-tagging added after 8.28.1 is not part of this backport. |
| Get Random Values 1.11.0 | Package the existing iOS Objective-C module and link Security. Retain Fishjam's exact peer version. |
| Screens 4.31.0 | Use Software Mansion’s published SwiftPM target and public headers. Expo SDK 58 still recommends 4.30.x; the registry workflow validates the exact 4.31.0 override separately. The Expo Router package keeps its direct RNScreens dependency. |
| Fishjam WebRTC 0.31.2 and Pulsar 1.7.0 | No compatible manifest was present in the verified release graph; each also needs its transitive iOS library integrated. |
| Passkey 3.6.2 | Split the existing Swift implementation from React Native's ObjC registration; both independently type-check for the simulator against RN 0.88.1's iOS headers. App linker/registration and passkey sign-in are still unverified. |
| Stripe 0.81.0 | The mixed Swift/Objective-C wrapper still needs a target split or equivalent upstream packaging. Stripe's config flag only switches the underlying Stripe iOS SDK, not its React Native wrapper. |

A manifest passing inspection is **not** a native compile. The SwiftPM build job stays strict; a successful resolution, compile, and functional smoke test are still required. Keep matched RevenueCat core/UI 11.1.0 while CocoaPods remains the supported default. RevenueCat 12.0.0 cannot replace the CocoaPods lane; switch both packages together only once the complete native app compiles via SwiftPM and its billing behavior can be verified.

## Work remaining

- Expo Router and each autolinked native package: verify actual package manifest / `swiftpmConfig`, including generated code and resources. Never silently exclude a required module.
- Local native-navigation: its current root Package.swift is a test-only layout package. Provide an app-compatible Expo module manifest while preserving Linux layout tests, with the full SwiftUI host and module registration.
- Stripe: verify pinned 0.81.0 SPM path and framework linkage; keep PaymentSheet and Apple Pay entitlements. Don't assume the current upstream plugin has the same behavior as the installed version.
- Nitro V1, VisionCamera, NitroImage, Rive, Nitro Canvas, Fast TFLite and SimdUTF: use native manifests and verify C++ / Objective-C++ / generated HybridView registration. Retain CocoaPods compatibility patches until the migration is proven.
- Viro, Skia, WebGPU, Reanimated/worklets, Fishjam/WebRTC, Sentry, Expo UI and all remaining app dependencies: verify package resolution, native compile, and runtime smoke tests.
- RevenueCat: upgrade both native core and UI to the compatible current 12.x version with a regenerated pnpm lockfile. Verify test mocks, configure, offerings, paywalls, purchase/restore, entitlement sync and platform guards. Do not claim a migration before real StoreKit sandbox testing.
- Validate EAS development/preview builds, native navigation and physical-device features; retain the existing strict Linux CI, Android/Quest/PICO and web checks.
- Make SPM the default only after all release gates pass. On a disposable checkout, unset the opt-in and regenerate the iOS project cleanly to return to CocoaPods.

## Upstream

- https://github.com/expo/expo/pull/51023
- https://reactnative.dev/blog/2026/10/19/react-native-0.88
- https://www.revenuecat.com/docs/sdk-guides/react-native-cocoapods-to-spm-migration
