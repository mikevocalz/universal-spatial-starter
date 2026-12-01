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

# --no-install would skip Expo's SwiftPM conversion. Do not use it here.
pnpm exec expo prebuild --clean --platform ios 2>&1 | tee "$logs/prebuild.log"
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
xcodebuild -project "$project" -scheme "$scheme" -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$logs/DerivedData" -clonedSourcePackagesDirPath "$logs/SourcePackages" \
  CODE_SIGNING_ALLOWED=NO build 2>&1 | tee "$logs/build.log"
# Keep uploaded diagnostics focused; derived products and downloaded sources
# are not evidence logs and are too large to upload.
