# Expo SDK 59 / SwiftPM migration

This is an experimental opt-in lane; CocoaPods remains the default until the native graph and billing flow pass. The opt-in is `ATELIER_IOS_SPM=1`. Do not add it to production EAS profiles before validating them.

## Build and launch gate

Use a disposable macOS checkout with Xcode 27:

```sh
pnpm install --frozen-lockfile
ATELIER_IOS_SPM=1 bash tooling/verify-ios-swiftpm.sh
```

The script refuses to replace an existing native directory unless explicitly allowed, cleanly regenerates iOS with Expo, requires the SwiftPM marker, resolves packages, and builds an unsigned Release simulator app. It installs the app on an isolated iPhone simulator and checks that the launched process stays alive for 20 seconds with an embedded bundle and no Metro connection. Install a compatible iOS simulator runtime in Xcode first. The launch log and screenshot are written alongside the build logs. This checks startup only, not screen behavior, StoreKit, or physical-device features.

For local troubleshooting without an installed runtime, `ATELIER_IOS_SPM_COMPILE_ONLY=1` builds Debug without running the app. The hosted gate does not set this flag.

## Verified dependency inventory

The first full Expo prebuild ([Actions run 46654231144](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46654231144)) stopped before Xcode dependency resolution. React Native detected ten incompatible native packages. Do not work around this by removing their iOS autolinks: that would produce incomplete navigation, authentication, payments, and calling.

| Package | Change in this branch |
| --- | --- |
| Gesture Handler 3.5.1 | Upstream SwiftPM manifest; retain the enum-header include guards required by the Starter. |
| SVG 15.16.2 | Upstream SwiftPM and Metal filter resources replace the local backport. |
| Keyboard Controller 1.25.0 | Use the upstream Swift and Objective-C target split. |
| Sentry 8.39.0 | Use the upstream SwiftPM wrapper and its pinned native SDK. |
| Get Random Values 2.1.0 | Use the upstream SwiftPM manifest. Check the Fishjam peer warning on device. |
| Screens 4.31.0 | Expose the canonical RNScreens target to Expo Router. |
| Fishjam WebRTC 0.32.0 and Pulsar 1.7.0 | Local manifests link the pinned WebRTC distribution and Pulsar iOS 1.4.0. The hosted Debug simulator build compiled with both. Native calling and haptics still need runtime verification. |
| Passkey 3.7.1 | Use the upstream manifest and verify Release bridge registration. |
| Stripe 0.81.0 | The local package splits the React Native Swift/Objective-C++ wrapper and links Stripe iOS 26.13.0. Release compiles its Fabric code with the same `NDEBUG` setting as prebuilt React Native. Objective-C runtime names and selectors stay unchanged. PaymentSheet and Apple Pay still need a sandbox/device run. |

A manifest passing inspection is **not** a native compile. The SwiftPM build job stays strict; a successful resolution, compile, and functional smoke test are still required. Keep matched RevenueCat core/UI 11.1.0 while CocoaPods remains the supported default. RevenueCat 12.0.0 cannot replace the CocoaPods lane; switch both packages together only once the complete native app compiles via SwiftPM and its billing behavior can be verified.

## SDK 59 integration

React Native 0.89.0 and Expo 59.0.1 use the SDK's Worklets adapter, Expo UI and
Application manifests. Reanimated 4.8.1 uses Worklets 0.14.1. This branch needs
the Sentry Swift package, so it pins 8.39.0 separately from the SDK matrix.
The two RevenueCat packages use 12.2.0. Test both CocoaPods and SwiftPM builds
before changing the default or shipping a new binary.

## Work remaining

- Expo Router and each autolinked native package: verify actual package manifest / `swiftpmConfig`, including generated code and resources. Never silently exclude a required module.
- Verify the app module and the separate layout test target on iOS.
- Stripe: verify pinned 0.81.0 SPM path and framework linkage; keep PaymentSheet and Apple Pay entitlements. Don't assume the current upstream plugin has the same behavior as the installed version.
- Nitro V1, VisionCamera, NitroImage, Rive, Nitro Canvas, Fast TFLite and SimdUTF: use native manifests and verify C++ / Objective-C++ / generated HybridView registration. Retain CocoaPods compatibility patches until the migration is proven.
- Viro, Skia, WebGPU, Reanimated/worklets, Fishjam/WebRTC, Sentry, Expo UI and all remaining app dependencies: verify package resolution, native compile, and runtime smoke tests.
- RevenueCat: Verify test mocks, configure, offerings, paywalls, purchase/restore, entitlement sync and platform guards. Do not claim a migration before real StoreKit sandbox testing.
- Validate EAS development/preview builds, native navigation and physical-device features; retain the existing strict Linux CI, Android/Quest/PICO and web checks.
- Make SPM the default only after all release gates pass. On a disposable checkout, unset the opt-in and regenerate the iOS project cleanly to return to CocoaPods.

## Upstream

- https://github.com/expo/expo/pull/51023
- https://reactnative.dev/blog/2026/10/19/react-native-0.88
- https://www.revenuecat.com/docs/sdk-guides/react-native-cocoapods-to-spm-migration
