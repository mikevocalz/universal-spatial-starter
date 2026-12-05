#!/usr/bin/env bash
# Run after a legitimate app build and before the runner cleans DerivedData.
# Captures the Rive compiler graph, not dependency bodies, caches, or credentials.
set -euo pipefail
derived=${1:?DerivedData path required}
out=${2:?diagnostics output required}
root="$derived/Build/Intermediates.noindex/RNRive.build"
test -d "$root" || { echo 'Rive compiler ran too late to produce inputs'; exit 0; }
mkdir -p "$out"
while IFS= read -r -d '' f; do
  rel="${f#"$derived/"}"
  mkdir -p "$out/$(dirname "$rel")"
  cp -- "$f" "$out/$rel"
done < <(find "$root" -type f \( -name 'RNRive-dependencies*.json' -o -name 'RNRive.SwiftFileList' -o -name 'RNRive-OutputFileMap.json' \) -print0)
