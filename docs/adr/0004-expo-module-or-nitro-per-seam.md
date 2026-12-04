# 4. Expo Module or Nitro for each native seam

Date: 2026-11-28

## Status

Accepted. The project's build rules ask for the choice to be recorded per seam, and this ADR is that record.

## Context

The build rules set two requirements. Any C++ layer is a Nitro HybridObject, with Nitrogen output committed and codegen run before Swift or Kotlin. Platform UI hosts, such as the Compose and SwiftUI rails, are Expo Modules or `@expo/ui` extensions.

What the repo has today:

- One local Expo module, `apps/mobile/modules/reserved-regions` (`expo-module.config.json`: `ReservedRegionsModule` on Apple, Kotlin sources on Android). It feeds hinge and reserved-region data to the placement policy. Its Kotlin package and Swift flag were renamed to this project's names after this ADR was written.
- Nitro V1 alpha (`react-native-nitro-modules` and `nitro-core` `1.0.0-alpha.nightly.138.g43e09c161101`, `pnpm-workspace.yaml:125-129`), used by the Rive, VisionCamera, nitro-image, fast-tflite and nitro-canvas forks.
- `@expo/ui` 58.0.30 has no Compose `NavigationRail` or `ModalNavigationDrawer`, and the documented way to add one is a local Expo module registering an `ExpoUIView`.
- None of the packages ATELIER adds for video, subscriptions or payments depends on Nitro: the Fishjam React Native client and its WebRTC fork, `react-native-purchases`, `react-native-purchases-ui` and `@stripe/stripe-react-native`.

## Decision

| Seam | Choice | Why |
|---|---|---|
| Android right rail (Compose `NavigationRail`) | Expo Module, as an `@expo/ui` Compose extension: `apps/mobile/modules/atelier-navigation` (`RailView`), JS host `packages/app/navigation/NativeNavigation.android.tsx` | A view host. The extension path is documented and gives `Host`, modifiers and children for free. |
| Apple right rail (SwiftUI) | Expo Module view: `apps/mobile/modules/native-navigation` (`RailView`), JS host `packages/app/navigation/NativeNavigation.ios.tsx` | A view host. `@expo/ui` documents no SwiftUI extension path, so it is a plain local Expo module view ([ADR 0003](0003-right-side-rail-per-platform.md)). |
| Left drawer on Android (Material 3 modal drawer) and Apple (leading panel) | Expo Module, same modules as the rails. Android: `atelier-navigation` (`DrawerView`), JS host `packages/app/navigation/NativeNavigation.android.tsx`. Apple: `apps/mobile/modules/native-navigation` (`DrawerView`), JS host `packages/app/navigation/NativeNavigation.ios.tsx` | View hosts. No installed `ModalNavigationDrawer`. |
| Reserved regions and hinge | Expo Module, kept | Already one; only its names change. Async events at posture change need no synchronous JSI call. |
| Camera frames for room capture | No new seam: the existing VisionCamera Nitro fork and `packages/camera/native-session.tsx` | `native-session.tsx` already supplies VisionCamera frames, so room capture reuses it. |
| AR placement and plane measuring | No new seam: the vendored Viro 3.3.0-moyo.1 | `ViroARPlane`, `ViroARPlaneSelector` and `ViroARScene.performARHitTestWithPoint` are in its typings ([ADR 0007](0007-room-capture-v1.md)). |
| Video calls, payments | No seam of ours: vendor modules used as shipped | Fishjam and Stripe ship their own native code and config plugins. |
| Subscriptions | No native seam of ours; a TypeScript `BillingAdapter` in `@acme/billing` (ADR 0014) | `react-native-purchases` 12.0.0 and `-ui` 12.0.0 need no config plugin on Expo SDK 58 (https://www.revenuecat.com/docs/getting-started/installation/expo.md). They peer `react-native >=0.88.0`, register legacy `NativeModules` (no codegen spec) and run on the New Architecture through the interop layer. iOS links the `RNPurchases` pod (PurchasesHybridCommon 21.0.0); its experimental SwiftPM manifest needs RN 0.88+. Expo Go runs RevenueCat's Preview API mode, so real purchases need a development build. |
| Crash reporting and tracing | No seam of ours: `@sentry/react-native` used as shipped | Sentry ships its own native SDKs, Expo config plugin and Metro config ([ADR 0017](0017-sentry-observability.md)). |
| Square in-person payments (Mobile Payments SDK: readers, Tap to Pay) | Expo Module: `apps/mobile/modules/square-mobile-payments` (`SquareMobilePayments`), config plugin `apps/mobile/plugins/withSquareMobilePayments.js`, JS facade `packages/square-pos` | Square ships the SDK as Swift and Kotlin binaries only, with no C++ layer. Every call is asynchronous and UI-presenting (payment sheet, reader settings), and the SDK needs launch-time hooks (iOS app delegate, Android `Application.onCreate`) that Expo Modules provide as `ExpoAppDelegateSubscriber` and `ApplicationLifecycleListener`. Nothing needs synchronous JSI or shared memory, so the Nitro rule does not apply. Square's own React Native package (`mobile-payments-sdk-react-native`) was not used: it ships no config plugin and exposes the access-token `authorize` call directly to JS, where this app keeps it behind a server capability check. |
| Any future native code with a C++ core, or a synchronous or zero-copy JS call (for example a mesh or GLB processing step) | Nitro HybridObject | The C++ rule above. Nitrogen output is committed before any Swift or Kotlin. |

The rule for a seam not in the table: a native view that renders platform UI is an Expo Module; native code with a C++ layer, or one that needs synchronous JSI or shared memory, is Nitro. A new seam adds a row here in the PR that creates it.

## Alternatives considered

- **Nitro HybridViews for the rails.** Nitro supports views, and the repo already registers Nitro HybridViews (`tooling/verify-nitro-pod-sources.mjs`). But the rail needs `@expo/ui`'s Compose `Host`, modifier registry and child composition, which only the Expo module path provides. Rejected for UI hosts.
- **One Expo module for everything native.** Rejected for C++: the project rule makes every C++ layer a Nitro HybridObject.
- **Fork `@expo/ui` to add a rail.** Rejected: a fork of a package that moves with every SDK release, for something the extension API already allows.

## Consequences

- The rails and drawer become local Expo modules under `apps/mobile/modules/`, next to `reserved-regions`. They need a development build; Expo Go cannot load them.
- Two native toolchains stay in the app, the Expo Modules API and Nitro V1 alpha. The Nitro pin moves only with the whole Nitro family, or the app fails with "Nitro was installed twice" (`pnpm-workspace.yaml:125-127`).
- Review: R1 (Margelo `api-design`, loaded from https://github.com/margelo/react-native-skills) reviews every new module's public API.
