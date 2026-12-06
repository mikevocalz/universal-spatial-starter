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
const { AndroidConfig, withAndroidManifest, withEntitlementsPlist, withInfoPlist, withProjectBuildGradle, withXcodeProject } = require('expo/config-plugins');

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
