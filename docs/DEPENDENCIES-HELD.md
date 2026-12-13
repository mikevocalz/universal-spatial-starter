# Dependency exceptions for SDK 59

Reviewed December 13, 2026 against the workspace registry audit and Expo
59.0.1. Follow [ADR 0009](adr/0009-dependency-policy.md) and repeat the
registry audit on upgrades. Use [the release checks](EXPO-59.md) before
changing native pins.

| Package | Selected | npm latest | Reason |
| --- | --- | --- | --- |
| graphql | 16.15.0 | 17.1.0 | Payload 4 beta.14 declares ^16.8.1. |
| @stripe/stripe-react-native | 0.81.0 | 0.87.0 | Expo 59.0.1 pins this native module exactly. Recheck the Metro projection and Apple Pay on upgrade. |
| @sentry/react-native | 8.28.1 | 8.39.0 | Expo specifies ~8.28.1. The mobile bundle also has a version-specific feedback form substitution. |
| react-native-keyboard-controller | 1.25.0 | 1.25.1 | Expo pins 1.25.0. |
| TypeScript compiler API | 6.0.3 | 7.0.2 | TypeScript 7 runs tsc. The ESLint parser and two AST tests require the earlier JavaScript API. |

Expo packages use the SDK 59 release line even when npm still labels SDK 58
as latest. React Native Web follows the SDK RC. Payload and its plugins use
4.0.0-beta.14 with the corresponding Better Auth adapter next release.
Nitro V1 and the audio API use nightly versions. The Shopify Skia name aliases
react-native-skia to share one native installation. Both Skia and WebGPU
select Dawn 158.1.0.

The Git and vendored versions of Viro, Nitro Canvas, Rive, Nitro Image,
Vision Camera, Fast TFLite and Kinetrell provide platform-specific APIs.
Check the commit pins, fork peer ranges, native ABI and [patches](../patches/README.md)
separately. A clean npm registry lookup does not verify native compatibility.
Transitive lockfile entries follow their parents' ranges. Keep Enriched HTML's
Tiptap menus aligned with its exact core version.
