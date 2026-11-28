#!/bin/zsh
# Usage: measure.sh <repo root> <output dir>
# Production builds for the size tables: web `next build` and `expo export`
# (Hermes bytecode and --no-bytecode) for iOS and Android. Same commands as
# BUNDLE-BASELINE.md "Commands". Then: python3 -I bundle-report.py <output dir>.
set -e
R=${1:A}
A=${2:A}
rm -rf $A; mkdir -p $A
cd $R
git rev-parse HEAD > $A/commit.txt
git status --porcelain > $A/dirty.txt

cd $R/apps/web
rm -rf .next-perf-lane
NEXT_DIST_DIR=.next-perf-lane NEXT_TELEMETRY_DISABLED=1 node scripts/next.mjs build > $A/web-build.log 2>&1
git -C $R checkout -- apps/web/tsconfig.json 2>/dev/null || true
node $R/docs/perf/scripts/web-sizes.mjs . .next-perf-lane > $A/web-sizes.json
mv .next-perf-lane $A/web-next-build

cd $R/apps/mobile
for p in ios android; do
  npx expo export --platform $p --source-maps --output-dir $A/expo-$p-hbc > $A/expo-$p-hbc.log 2>&1
  npx expo export --platform $p --source-maps --no-bytecode --output-dir $A/expo-$p-js > $A/expo-$p-js.log 2>&1
done
git -C $R status --porcelain > $A/dirty-after.txt
