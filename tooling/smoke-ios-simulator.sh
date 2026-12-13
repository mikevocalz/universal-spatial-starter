#!/usr/bin/env bash
# Boot an isolated simulator and exercise the embedded application without Metro.
set -euo pipefail

products="${1:?Usage: smoke-ios-simulator.sh BUILD_PRODUCTS_DIR LOG_DIR}"
logs="${2:?Missing log directory}"
mkdir -p "$logs"
exec > >(tee "$logs/simulator-launch.log") 2>&1

shopt -s nullglob
apps=("$products"/*.app)
if [[ "${#apps[@]}" != 1 ]]; then
  echo "Expected one simulator application in $products; found ${#apps[@]}."
  exit 1
fi
app="${apps[0]}"
bundle_id="$(plutil -extract CFBundleIdentifier raw -o - "$app/Info.plist")"
executable="$(plutil -extract CFBundleExecutable raw -o - "$app/Info.plist")"
if [[ -z "$bundle_id" || -z "$executable" || ! -x "$app/$executable" || ! -s "$app/main.jsbundle" ]]; then
  echo "The release app is missing its identity, executable, or embedded JavaScript bundle."
  exit 1
fi

# Prefer the newest usable iOS runtime. Use identifiers so new iPhone model
# names and existing or booted runner simulators do not affect the test.
xcrun simctl list -j > "$logs/simulator-inventory.json"
selection="$(node - "$logs/simulator-inventory.json" <<'NODE'
const { readFileSync } = require('node:fs');
const { runtimes, devicetypes } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const version = (value) => String(value).split('.').map(Number);
const compatible = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] || 0) - (b[i] || 0);
    if (difference) return difference;
  }
  return 0;
};
const isPhone = (item) => item.productFamily === 'iPhone' &&
  typeof item.identifier === 'string' && item.identifier.startsWith('com.apple.CoreSimulator.SimDeviceType.');
const supportedPhones = (runtime) => Array.isArray(runtime.supportedDeviceTypes)
  ? runtime.supportedDeviceTypes.filter(isPhone)
  : devicetypes.filter((item) => isPhone(item) && item.minRuntimeVersionString &&
    compatible(version(runtime.version), version(item.minRuntimeVersionString)) >= 0 &&
    (!item.maxRuntimeVersionString || compatible(version(runtime.version), version(item.maxRuntimeVersionString)) <= 0));
const ios = runtimes.filter((item) => item.isAvailable && item.identifier.startsWith('com.apple.CoreSimulator.SimRuntime.iOS-'))
  .sort((a, b) => compatible(version(b.version), version(a.version)) || supportedPhones(b).length - supportedPhones(a).length);
for (const runtime of ios) {
  // Some runtime variants support only one model even though the global
  // device catalog lists several with a matching min/max OS version.
  const target = supportedPhones(runtime)[0];
  if (target) {
    process.stdout.write(`${target.identifier} ${runtime.identifier}`);
    process.exit(0);
  }
}
console.error('No available iOS runtime with a compatible iPhone device type. Install an iOS Simulator runtime on this Xcode runner.');
process.exitCode = 1;
NODE
)"
read -r device_type runtime <<< "$selection"
simulator="$(xcrun simctl create 'Atelier SwiftPM smoke' "$device_type" "$runtime")"
cleanup() {
  local status=$?
  trap - EXIT
  if (( status != 0 )); then
    xcrun simctl spawn "$simulator" log show --style compact --last 2m \
      --predicate "process == \"$executable\"" > "$logs/simulator-app-process.log" 2>&1 || true
  fi
  xcrun simctl shutdown "$simulator" >/dev/null 2>&1 || true
  xcrun simctl delete "$simulator" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

echo "Booting $device_type on $runtime."
xcrun simctl bootstatus "$simulator" -b
xcrun simctl status_bar "$simulator" override --time '9:41' >/dev/null || true
xcrun simctl install "$simulator" "$app"
launch="$(xcrun simctl launch "$simulator" "$bundle_id")"
printf '%s\n' "$launch"
pid="${launch##*: }"
if [[ ! "$pid" =~ ^[1-9][0-9]*$ ]]; then
  echo "Could not determine the simulator application PID from simctl."
  exit 1
fi
for ((i = 0; i < 4; i++)); do
  sleep 5
  command_path="$(ps -ww -p "$pid" -o comm= || true)"
  if [[ "$command_path" != */"${app##*/}"/"$executable" ]]; then
    echo "The simulator app process did not survive launch (PID $pid)."
    exit 1
  fi
done
xcrun simctl io "$simulator" screenshot "$logs/simulator-launch.png"
echo 'Embedded-bundle application installed, launched, and stayed running for 20 seconds.'
