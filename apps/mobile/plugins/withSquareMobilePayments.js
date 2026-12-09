// Native setup for Square's Mobile Payments SDK (apps/mobile/modules/square-mobile-payments).
// Requirements from Square's docs and SDK repos:
//   iOS     https://developer.squareup.com/docs/mobile-payments-sdk/ios
//           https://github.com/square/mobile-payments-sdk-ios (README: setup build phase)
//   Android https://developer.squareup.com/docs/mobile-payments-sdk/android
//           https://github.com/square/mobile-payments-sdk-android
//   Tap to Pay on iPhone https://developer.squareup.com/docs/mobile-payments-sdk/ios/tap-to-pay
//
// Options (all optional):
//   applicationId     Square application id. Public: Square's browser and mobile
//                     SDKs are initialized with it. Defaults to SQUARE_APPLICATION_ID
//                     at prebuild. Unset: the SDK is not initialized and the app
//                     reports the reader and Tap to Pay channels as unsupported.
//   tapToPayIPhone    true adds Apple's Tap to Pay entitlement. Apple grants it per
//                     team on request; a build that claims it without the grant fails
//                     to sign, so it stays off until the owner has it.
//   squareStand       true declares the Square Stand and reader accessory protocols.
//                     External accessory protocols need Apple MFi approval at review.
const { AndroidConfig, withAndroidManifest, withDangerousMod, withEntitlementsPlist, withInfoPlist, withProjectBuildGradle, withXcodeProject } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const SQUARE_MAVEN = 'https://sdk.squareup.com/public/android/';
const APPLICATION_ID_KEY = 'dev.spatialstarter.square.APPLICATION_ID';
const TAP_TO_PAY_ENTITLEMENT = 'com.apple.developer.proximity-reader.payment.acceptance';
const SETUP_PHASE_NAME = 'Square Mobile Payments SDK setup';
// Square's README: run the framework's setup script after the frameworks are embedded.
const SETUP_SCRIPT = [
  'SETUP_SCRIPT="${BUILT_PRODUCTS_DIR}/${FRAMEWORKS_FOLDER_PATH}/SquareMobilePaymentsSDK.framework/setup"',
  'if [ -f "$SETUP_SCRIPT" ]; then',
  // Square re-signs the relocated embedded frameworks even when Xcode skips
  // app signing. The simulator can sign them ad hoc without a certificate.
  '  if [ "${PLATFORM_NAME:-}" = "iphonesimulator" ] && [ "${ACTION:-build}" = "build" ] && [ "${CODE_SIGNING_ALLOWED:-}" = "NO" ] && [ -z "${EXPANDED_CODE_SIGN_IDENTITY:-}" ]; then',
  '    EXPANDED_CODE_SIGN_IDENTITY=- "$SETUP_SCRIPT"',
  '  else',
  '    "$SETUP_SCRIPT"',
  '  fi',
  'fi',
].join('\n');

const USAGE = {
  NSBluetoothAlwaysUsageDescription: 'Bluetooth connects Square card readers to take in-person payments.',
  NSLocationWhenInUseUsageDescription: 'Square needs your location to take card payments where you are.',
  NSMicrophoneUsageDescription: 'The microphone connects Square magstripe readers that plug into the headphone jack.',
};
const ACCESSORY_PROTOCOLS = ['com.squareup.s020', 'com.squareup.s025', 'com.squareup.s089', 'com.squareup.protocol.stand'];

function resolveOptions(options = {}) {
  const applicationId = (options.applicationId ?? process.env.SQUARE_APPLICATION_ID ?? '').trim();
  if (applicationId && !/^(sandbox-)?sq0id[a-z]-[A-Za-z0-9_-]{10,}$/.test(applicationId)) {
    throw new Error('withSquareMobilePayments: applicationId is not a Square application id (sq0idp-... or sandbox-sq0idb-...).');
  }
  return { applicationId, tapToPayIPhone: options.tapToPayIPhone === true, squareStand: options.squareStand === true };
}

/** Info.plist: usage strings (kept when the app already set its own), the application id, and the optional flags. */
function setInfoPlist(plist, options) {
  const next = { ...plist };
  for (const [key, text] of Object.entries(USAGE)) {
    if (!next[key]) next[key] = text;
  }
  if (options.applicationId) next.SquareApplicationID = options.applicationId;
  else delete next.SquareApplicationID;
  next.SquareTapToPayEntitlement = options.tapToPayIPhone;
  if (options.squareStand) {
    const current = Array.isArray(next.UISupportedExternalAccessoryProtocols) ? next.UISupportedExternalAccessoryProtocols : [];
    next.UISupportedExternalAccessoryProtocols = [...new Set([...current, ...ACCESSORY_PROTOCOLS])];
  }
  return next;
}

function setEntitlements(entitlements, options) {
  const next = { ...entitlements };
  if (options.tapToPayIPhone) next[TAP_TO_PAY_ENTITLEMENT] = true;
  else delete next[TAP_TO_PAY_ENTITLEMENT];
  return next;
}

/** Adds Square's Maven repository to allprojects once. */
function addSquareMaven(contents) {
  if (contents.includes(SQUARE_MAVEN)) return contents;
  const allprojects = /allprojects\s*\{\s*repositories\s*\{/;
  if (!allprojects.test(contents)) throw new Error('withSquareMobilePayments: allprojects.repositories not found in android/build.gradle.');
  return contents.replace(allprojects, (opening) => `${opening}\n    maven { url '${SQUARE_MAVEN}' }`);
}

/**
 * Manifest: the application id as meta-data, and the SDK's microphone feature
 * made optional so the Play Store does not hide the app from devices without
 * one (only headphone-jack magstripe readers use it).
 */
function setAndroidManifest(manifest, options) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  if (options.applicationId) {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, APPLICATION_ID_KEY, options.applicationId);
  } else {
    AndroidConfig.Manifest.removeMetaDataItemFromMainApplication(app, APPLICATION_ID_KEY);
  }
  const root = manifest.manifest;
  root.$ = { ...root.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
  const features = (root['uses-feature'] ?? []).filter((f) => f.$['android:name'] !== 'android.hardware.microphone');
  features.push({ $: { 'android:name': 'android.hardware.microphone', 'android:required': 'false', 'tools:replace': 'android:required' } });
  root['uses-feature'] = features;
  return manifest;
}

/** Adds the setup Run Script as the app target's last build phase and turns off user script sandboxing, as Square's README requires. */
function addSetupPhase(project) {
  const target = project.getFirstTarget();
  const phases = project.hash.project.objects.PBXShellScriptBuildPhase ?? {};
  const existing = Object.values(phases).find((phase) => typeof phase === 'object' && phase.name === `"${SETUP_PHASE_NAME}"`);
  if (existing) {
    // Match xcode.addBuildPhase encoding when updating an existing prebuild.
    existing.shellScript = `"${SETUP_SCRIPT.replaceAll('"', '\\"')}"`;
  } else {
    project.addBuildPhase([], 'PBXShellScriptBuildPhase', SETUP_PHASE_NAME, target.uuid, { shellPath: '/bin/sh', shellScript: SETUP_SCRIPT });
  }
  const configurations = project.pbxXCBuildConfigurationSection();
  for (const config of Object.values(configurations)) {
    if (typeof config !== 'object' || !config.buildSettings || !config.buildSettings.PRODUCT_NAME) continue;
    config.buildSettings.ENABLE_USER_SCRIPT_SANDBOXING = 'NO';
  }
  return project;
}

const PODFILE_BEGIN = '  # @generated begin square-mobile-payments-cocoapods (apps/mobile/plugins/withSquareMobilePayments.js)';
const PODFILE_END = '  # @generated end square-mobile-payments-cocoapods';
// CocoaPods appends "[CP] Embed Pods Frameworks" after the phases prebuild wrote,
// so the setup phase would run before Square's framework is embedded (a silent
// no-op). Square's README wants it after that phase. The embed script also strips
// simulator slices in place with lipo, which fails on Square's framework because
// rsync -a keeps its read-only folders: lipo cannot replace the binary and stops
// with "open() failed, errno=17 (File exists)", and the setup script could not
// move the nested frameworks out. Both fixes run once pods are
// integrated and leave builds without the CocoaPods embed phase untouched.
const PODFILE_FIXUPS = [
  "  Dir.glob(File.join(installer.sandbox.root.to_s, 'Target Support Files', '*', '*-frameworks.sh')).each do |script|",
  '    text = File.read(script)',
  "    next if text.include?('square-mobile-payments: writable before lipo')",
  "    patched = text.sub(/^(strip_invalid_archs\\(\\) \\{\\n\\s*binary=\"\\$1\"\\n)/) { \"#{$1}  # square-mobile-payments: writable before lipo\\n  chmod -R u+w \\\"$(dirname \\\"$binary\\\")\\\" 2>/dev/null || true\\n\" }",
  "    Pod::UI.warn(\"Square: strip_invalid_archs not found in #{script}\") if patched == text",
  '    File.write(script, patched) if patched != text',
  '  end',
  '  installer.aggregate_targets.map(&:user_project).compact.uniq.each do |project|',
  '    moved = false',
  '    project.native_targets.each do |target|',
  '      phases = target.build_phases',
  `      setup = phases.find { |phase| phase.respond_to?(:name) && phase.name == '${SETUP_PHASE_NAME}' }`,
  "      embed = phases.find { |phase| phase.respond_to?(:name) && phase.name == '[CP] Embed Pods Frameworks' }",
  '      next unless setup && embed && phases.index(setup) < phases.index(embed)',
  '      phases.delete(setup)',
  '      phases.insert(phases.index(embed) + 1, setup)',
  '      moved = true',
  '    end',
  '    project.save if moved',
  '  end',
].join('\n');

/** Adds the CocoaPods fixups to the Podfile's post_integrate hook, once. */
function addPodfileFixups(contents) {
  let podfile = contents;
  const start = podfile.indexOf(PODFILE_BEGIN);
  if (start !== -1) {
    const stop = podfile.indexOf(PODFILE_END, start);
    if (stop === -1) throw new Error('withSquareMobilePayments: unterminated generated block in the Podfile.');
    podfile = podfile.slice(0, start) + podfile.slice(stop + PODFILE_END.length + 1);
  }
  const block = `${PODFILE_BEGIN}\n${PODFILE_FIXUPS}\n${PODFILE_END}\n`;
  const hook = /^post_integrate do \|(\w+)\|\n/m.exec(podfile);
  if (hook) {
    if (hook[1] !== 'installer') throw new Error('withSquareMobilePayments: the Podfile post_integrate hook must name its argument installer.');
    const at = hook.index + hook[0].length;
    return podfile.slice(0, at) + block + podfile.slice(at);
  }
  return `${podfile.replace(/\n*$/, '\n')}\npost_integrate do |installer|\n${block}end\n`;
}

module.exports = function withSquareMobilePayments(config, rawOptions) {
  const options = resolveOptions(rawOptions);
  config = withInfoPlist(config, (mod) => {
    mod.modResults = setInfoPlist(mod.modResults, options);
    return mod;
  });
  config = withEntitlementsPlist(config, (mod) => {
    mod.modResults = setEntitlements(mod.modResults, options);
    return mod;
  });
  config = withXcodeProject(config, (mod) => {
    mod.modResults = addSetupPhase(mod.modResults);
    return mod;
  });
  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      if (fs.existsSync(podfile)) fs.writeFileSync(podfile, addPodfileFixups(fs.readFileSync(podfile, 'utf8')));
      return cfg;
    },
  ]);
  config = withProjectBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') throw new Error('withSquareMobilePayments: expected a Groovy android/build.gradle.');
    mod.modResults.contents = addSquareMaven(mod.modResults.contents);
    return mod;
  });
  return withAndroidManifest(config, (mod) => {
    mod.modResults = setAndroidManifest(mod.modResults, options);
    return mod;
  });
};

module.exports.resolveOptions = resolveOptions;
module.exports.setInfoPlist = setInfoPlist;
module.exports.setEntitlements = setEntitlements;
module.exports.addSquareMaven = addSquareMaven;
module.exports.setAndroidManifest = setAndroidManifest;
module.exports.SETUP_PHASE_NAME = SETUP_PHASE_NAME;
module.exports.addSetupPhase = addSetupPhase;
module.exports.addPodfileFixups = addPodfileFixups;
