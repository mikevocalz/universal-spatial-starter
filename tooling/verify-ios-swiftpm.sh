#!/usr/bin/env bash
# Use a clean checkout. This is a real native build gate, not a Metro export.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "$(uname -s)" != Darwin ]]; then
  echo "SwiftPM iOS compilation requires macOS and Xcode." >&2
  exit 1
fi
if [[ "${ATELIER_IOS_SPM:-}" != 1 ]]; then
  echo "Set ATELIER_IOS_SPM=1 to enable the migration lane." >&2
  exit 1
fi
cd "$root/apps/mobile"
if [[ -d ios && "${ATELIER_IOS_SPM_REGENERATE:-}" != 1 ]]; then
  echo "Refusing to delete existing ios/; use a disposable checkout or set ATELIER_IOS_SPM_REGENERATE=1 explicitly." >&2
  exit 1
fi
logs="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/atelier-ios-swiftpm"
mkdir -p "$logs"
xcodebuild -version | tee "$logs/xcode.log"

# Catch a regression in the unsigned Square embed phase before compiling iOS.
node --test plugins/withSquareMobilePayments.test.cjs 2>&1 | tee "$logs/square-setup-preflight.log"
node --test "$root/tooling/smoke-ios-simulator.test.mjs" 2>&1 | tee "$logs/simulator-smoke-preflight.log"

# Match the SDK used by the simulator compile below. Runtime #available alone
# cannot compile references to APIs absent from the selected SDK.
simulator_sdk="$(xcrun --sdk iphonesimulator --show-sdk-version)"
if [[ ! "$simulator_sdk" =~ ^([0-9]+)\.([0-9]+)(\.[0-9]+)?$ ]]; then
  echo "Unexpected iOS Simulator SDK version: $simulator_sdk" >&2
  exit 1
fi
major="${BASH_REMATCH[1]}"
minor="${BASH_REMATCH[2]}"
export ATELIER_SPM_HAS_UIKIT_RESERVED_REGIONS=0
if (( major > 27 || (major == 27 && minor >= 1) )); then
  export ATELIER_SPM_HAS_UIKIT_RESERVED_REGIONS=1
fi
printf 'iOS Simulator SDK: %s; reserved regions: %s\n' "$simulator_sdk" "$ATELIER_SPM_HAS_UIKIT_RESERVED_REGIONS" | tee -a "$logs/xcode.log"

# --no-install would skip Expo's SwiftPM conversion. Do not use it here.
if ! pnpm exec expo prebuild --clean --platform ios 2>&1 | tee "$logs/prebuild.log"; then
  # Expo's RN downloader can lose a hosted connection mid-archive. Retry
  # only this recognized transport failure, once, before invoking Xcode.
  if grep -Eq 'Failed to download [0-9]+ of [0-9]+ artifact\(s\)' "$logs/prebuild.log" &&
     grep -Eiq 'FAILED - (terminated|.*timed out|.*connection reset)' "$logs/prebuild.log"; then
    mv "$logs/prebuild.log" "$logs/prebuild-first-attempt.log"
    echo "React Native SwiftPM download interrupted; retrying clean prebuild once." >&2
    sleep 4
    pnpm exec expo prebuild --clean --platform ios 2>&1 | tee "$logs/prebuild.log"
  else
    exit 1
  fi
fi
# These C++ interop packages must stay on the generated physical paths.
check_rive_package_paths() {
  local package alias
  for package in RNRive NitroModules; do
    alias="ios/build/generated/autolinking/libs/$package"
    if [[ -L "$alias" || ! -f "$alias/Package.swift" ]]; then
      echo "Expected a physical SwiftPM package at $alias." >&2
      return 1
    fi
  done
}
check_rive_package_paths
# Do not fall through to a long Xcode build if Expo Router's native screen
# package is once again linked only to the app and not to ExpoRouter itself.
router_manifest="ios/build/generated/autolinking/expo/expo-source/ExpoRouter/Package.swift"
if ! grep -Fq '.package(name: "RNScreens", path:' "$router_manifest" ||
   ! grep -Fq '.product(name: "RNScreens", package: "RNScreens")' "$router_manifest"; then
  echo "ExpoRouter SwiftPM target is missing its direct RNScreens dependency." >&2
  exit 1
fi
markers=()
while IFS= read -r marker; do markers+=("$marker"); done < <(find ios -maxdepth 2 -type f -name .spm-injected.json)
if [[ "${#markers[@]}" != 1 ]]; then
  echo "Expected exactly one React Native SwiftPM marker; found ${#markers[@]}." >&2
  exit 1
fi
project="$(dirname "${markers[0]}")"
scheme="$(basename "$project" .xcodeproj)"
cp "${markers[0]}" "$logs/spm-injected.json"
# An actual Xcode project, not the legacy CocoaPods workspace.
xcodebuild -resolvePackageDependencies -project "$project" -scheme "$scheme" \
  -clonedSourcePackagesDirPath "$logs/SourcePackages" 2>&1 | tee "$logs/resolve.log"
# A release simulator build embeds the JavaScript bundle and does not depend on
# a Metro server or the development-client launcher at boot.
configuration=Release
if [[ "${ATELIER_IOS_SPM_COMPILE_ONLY:-}" == 1 ]]; then
  configuration=Debug
fi
# The destination selects the simulator SDK for the app. A global -sdk also
# retargets build-time SwiftPM macro tools, which must stay on the Mac host.
if ! xcodebuild -project "$project" -scheme "$scheme" -configuration "$configuration" \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$logs/DerivedData" -clonedSourcePackagesDirPath "$logs/SourcePackages" \
  CODE_SIGNING_ALLOWED=NO build 2>&1 | tee "$logs/build.log"; then
  # Paths and module names only. No environment, binary cache, or signing data.
  app_build="$logs/DerivedData/Build/Intermediates.noindex/$scheme.build"
  if [[ -d "$app_build" ]]; then
    while IFS= read -r -d '' input; do
      printf '\n--- %s ---\n' "${input#"$app_build/"}"
      cat "$input"
    done < <(find "$app_build" -type f \( -name "$scheme-dependencies-*.json" -o -name all-product-headers.yaml \) -print0) \
      > "$logs/app-clang-inputs.log"
  fi
  # Debug and Release can disagree on the ABI of prebuilt React Native and
  # on exported Swift classes used by Objective-C bridge registration.
  # Record only matching symbol names from the affected package objects.
  while IFS= read -r -d '' object; do
    printf '\n--- %s ---\n' "${object#"$logs/DerivedData/"}"
    xcrun nm -arch arm64 -g "$object" 2>/dev/null |
      grep -E 'OBJC_CLASS_.*(Passkey|ConnectAccountOnboardingViewManager|PaymentMethodMessagingElementView)|DebugStringConvertible|Sealable' || true
  done < <(find "$logs/DerivedData/Build" -type f \( -name PasskeyImplementation.o -o -name stripe_react_native.o -o -name StripeReactNative.o \) -print0 2>/dev/null) > "$logs/release-interop-symbols.log"
  exit 1
fi
# The Xcode scheme runs React Native autolinking again at build time.
check_rive_package_paths
if [[ "$configuration" == Release ]]; then
  bash "$root/tooling/smoke-ios-simulator.sh" "$logs/DerivedData/Build/Products/Release-iphonesimulator" "$logs"
else
  echo "Compile-only mode. The simulator launch did not run."
fi
# Keep uploaded diagnostics focused; derived products and downloaded sources
# are not evidence logs and are too large to upload.
