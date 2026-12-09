#!/usr/bin/env bash
# Verify Expo's default CocoaPods lane without touching an existing native tree.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root/apps/mobile"
if [[ "$(uname -s)" != Darwin || -e ios || "${ATELIER_IOS_SPM:-}" == 1 ]]; then
  echo "Use a disposable macOS checkout without ios/ and with ATELIER_IOS_SPM unset." >&2
  exit 1
fi

logs="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/atelier-ios-cocoapods"
mkdir -p "$logs"
xcodebuild -version | tee "$logs/xcode.log"
pod --version | tee "$logs/cocoapods.log"
pnpm exec expo prebuild --clean --platform ios 2>&1 | tee "$logs/prebuild.log"

shopt -s nullglob
workspaces=(ios/*.xcworkspace)
if [[ "${#workspaces[@]}" != 1 || ! -s ios/Podfile.lock || ! -s ios/Pods/Manifest.lock ]]; then
  echo "Expected one CocoaPods workspace and installed pods from clean Expo prebuild." >&2
  exit 1
fi
cmp ios/Podfile.lock ios/Pods/Manifest.lock
if [[ -n "$(find ios -maxdepth 2 -name .spm-injected.json -print -quit)" ]]; then
  echo "The CocoaPods fallback unexpectedly enabled React Native SwiftPM." >&2
  exit 1
fi

workspace="${workspaces[0]}"
scheme="$(basename "$workspace" .xcworkspace)"
xcodebuild -workspace "$workspace" -scheme "$scheme" -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$logs/DerivedData" \
  CODE_SIGNING_ALLOWED=NO build 2>&1 | tee "$logs/build.log"
echo "The default CocoaPods workspace compiled. No application launch was attempted."
