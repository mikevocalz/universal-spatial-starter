# Expo SDK 58 / SwiftPM migration

This is an experimental opt-in lane; CocoaPods remains the default until the native graph and billing flow pass. The opt-in is `ATELIER_IOS_SPM=1`. Do not add it to production EAS profiles before validating them.

## First gate

Use a disposable macOS checkout with Xcode 27:

```sh
pnpm install --frozen-lockfile
ATELIER_IOS_SPM=1 bash tooling/verify-ios-swiftpm.sh
```

The script rejects Linux, rejects accidental use without the opt-in, refuses to remove an existing native directory unless explicitly allowed, runs clean Expo prebuild with installation, requires React Native's SwiftPM marker, resolves the package graph, and compiles for the iOS simulator with signing disabled. GitHub Actions uses the Xcode 27 runner. A failed stage must fail the job; the marker alone is not a passing native build.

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
