const assert = require('node:assert/strict');
const test = require('node:test');
const { addSquareMaven, resolveOptions, setAndroidManifest, setEntitlements, setInfoPlist } = require('./withSquareMobilePayments');

const APP_ID = 'sandbox-sq0idb-AbCdEfGhIjKlMnOp';
const ENTITLEMENT = 'com.apple.developer.proximity-reader.payment.acceptance';

test('reads the application id from the environment and refuses anything that is not one', () => {
  const previous = process.env.SQUARE_APPLICATION_ID;
  process.env.SQUARE_APPLICATION_ID = APP_ID;
  try {
    assert.equal(resolveOptions().applicationId, APP_ID);
    assert.equal(resolveOptions({ applicationId: '' }).applicationId, '');
    assert.throws(() => resolveOptions({ applicationId: 'EAAAl-an-access-token' }), /not a Square application id/);
  } finally {
    if (previous === undefined) delete process.env.SQUARE_APPLICATION_ID;
    else process.env.SQUARE_APPLICATION_ID = previous;
  }
});

test('Info.plist gets usage strings without overwriting the app own, and the Tap to Pay flag follows the option', () => {
  const plist = setInfoPlist({ NSMicrophoneUsageDescription: 'Video calls use the microphone.' }, resolveOptions({ applicationId: APP_ID }));
  assert.equal(plist.NSMicrophoneUsageDescription, 'Video calls use the microphone.');
  assert.match(plist.NSBluetoothAlwaysUsageDescription, /Square card readers/);
  assert.equal(plist.SquareApplicationID, APP_ID);
  assert.equal(plist.SquareTapToPayEntitlement, false);
  assert.equal(plist.UISupportedExternalAccessoryProtocols, undefined);
  const stand = setInfoPlist({ UISupportedExternalAccessoryProtocols: ['com.example.other'] }, resolveOptions({ applicationId: APP_ID, squareStand: true }));
  assert.deepEqual(stand.UISupportedExternalAccessoryProtocols, ['com.example.other', 'com.squareup.s020', 'com.squareup.s025', 'com.squareup.s089', 'com.squareup.protocol.stand']);
  assert.equal(setInfoPlist({ SquareApplicationID: 'stale' }, resolveOptions({ applicationId: '' })).SquareApplicationID, undefined);
});

test('the Tap to Pay entitlement is added only on request and removed otherwise', () => {
  assert.equal(setEntitlements({}, resolveOptions({ applicationId: APP_ID, tapToPayIPhone: true }))[ENTITLEMENT], true);
  assert.equal(ENTITLEMENT in setEntitlements({ [ENTITLEMENT]: true }, resolveOptions({ applicationId: APP_ID })), false);
});

test('Square Maven repository is added once', () => {
  const gradle = "allprojects {\n  repositories {\n    google()\n    mavenCentral()\n  }\n}\n";
  const patched = addSquareMaven(gradle);
  assert.match(patched, /repositories \{\n    maven \{ url 'https:\/\/sdk\.squareup\.com\/public\/android\/' \}/);
  assert.equal(addSquareMaven(patched), patched);
  assert.throws(() => addSquareMaven('buildscript {}'), /allprojects/);
});

test('manifest carries the application id and makes the SDK microphone feature optional', () => {
  const manifest = { manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] } };
  const patched = setAndroidManifest(manifest, resolveOptions({ applicationId: APP_ID }));
  assert.deepEqual(patched.manifest.application[0]['meta-data'], [{ $: { 'android:name': 'dev.spatialstarter.square.APPLICATION_ID', 'android:value': APP_ID } }]);
  assert.deepEqual(patched.manifest['uses-feature'], [{ $: { 'android:name': 'android.hardware.microphone', 'android:required': 'false', 'tools:replace': 'android:required' } }]);
  assert.equal(patched.manifest.$['xmlns:tools'], 'http://schemas.android.com/tools');
  const again = setAndroidManifest(patched, resolveOptions({ applicationId: '' }));
  assert.equal((again.manifest.application[0]['meta-data'] ?? []).length, 0);
  assert.equal(again.manifest['uses-feature'].length, 1);
});
