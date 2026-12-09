# Expo SDK 59 canary validation

This is a disposable test branch. Production remains on SDK 58. Do not
merge, build remotely via EAS, publish an update, or deploy this branch.

## Candidate matrix

- Expo and bundled Expo packages use the exact December 2 canary
  `59.0.0-canary-20261202212253-0a54c1b2aa55839ae9b668e6412fa888ee8e7ac9`.
- React Native, Metro config and the Jest preset use `0.89.0-rc.4`.
  React Native Web uses the bundled `0.22.0-canary-20261202-18668de`.
- Keep React and React DOM at `19.3.1`. It satisfies React Native's
  `^19.3.0` peer and Payload's `^19.3.1` peer. Worklets and Reanimated
  move together to `0.14.0` and `4.8.0`.
- The repo's patched Skia 3.13.1 alias, WebGPU 0.26.0, Nitro, Rive,
  VisionCamera, Viro, Fishjam and PICO/Quest integrations retain their
  existing pins. This preserves their shared native dependencies and lets
  the validation identify SDK-related failures separately from upgrades to
  those modules. Skia is intentionally not replaced by Expo's 2.x alias.
- The vendored Viro package was qualified with SDK 58. Its Expo, React Native
  Web and visionOS peer declarations do not cover this matrix. React Native
  `0.89.0-rc.4` is a pre-release, so its reported peer mismatches also need
  review even where the eventual 0.89 stable range would match. No peer
  declarations were widened to imply native compatibility.
- Expo's canary autolinking patch carries forward the Swift macro scan
  timeout for the renamed `scanPackages` API.

## Local checks

Use the repository's Node and pnpm pins. These commands do not publish or deploy.

```sh
pnpm install --frozen-lockfile
EXPO_OFFLINE=1 pnpm --filter mobile exec expo install --check
pnpm --filter mobile test
pnpm --filter mobile typecheck
pnpm --filter @acme/app test:native
pnpm --filter mobile exec expo export --platform web --output-dir dist-web-ci
pnpm --filter mobile exec expo prebuild --platform android --no-install
pnpm spatial:verify-android
pnpm verify:routes
```

Web exports and successful config generation do not establish native
compatibility. On native devices, exercise app launch and route transitions,
camera preview and frame processors, Fishjam capture and two-way playback,
Skia/WebGPU rendering, native authentication and payment sheets, and the
Viro scene and hand tracking on the applicable headset. Use local builds
with test accounts and a non-production backend.

## Verification on December 9, 2026

| Check | Result |
| --- | --- |
| Frozen pnpm 12.25.1 install | Passed with library peer and deprecation findings |
| Offline Expo dependency check | Passed for the bundled matrix, excluding the intentional React and React DOM pins |
| Mobile typecheck and tests | Passed, 16/16 tests |
| Native React render regressions | Passed, 61/61 mocked host tests in 13 suites. Expo's Jest preset emitted a transform allowlist warning without failing the suite. |
| Android Expo prebuild, no install | Passed. The generated mobile, Quest and PICO project manifests passed the existing XR contract. Nothing was compiled or run on a device. |
| Swift macro scan timeout | The installed canary patch honored the 30-second default and a valid override, and ignored invalid overrides in a scanner stub. An Xcode build is still needed. |
| Native bundling and pod audit | The iOS JS export in the PICO dependency-graph test was killed with exit 137 before it produced an artifact. CocoaPods source audit needs Ruby, unavailable on this runner. |
| Production web export | The default Metro export and one-worker attempt both terminated before writing a bundle. The direct retry exited 137. Use the existing Expo web CI job to validate the optimized bundle and Skia browser behavior. |
| Source regressions | The 57 live routes, four Rive artboards, TypeGPU compiler resolution and strict semantic UI audit passed. Radius and colour checks found pre-existing styling issues outside the canary changes. |

`pnpm peers check` still flags explicit Expo 58 / RN 0.88 qualification
limits in XR and Nitro packages, explicit RN and Worklets caps in Kinetrell,
and stable-only ranges in PostHog Mobile. Keep this open until the affected
native packages pass physical-device tests. A broad npm range excluding
pre-releases is not proof of a runtime break, but it is not a compatibility
guarantee either.
