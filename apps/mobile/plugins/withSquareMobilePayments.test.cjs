const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { SETUP_PHASE_NAME, addPodfileFixups, addSetupPhase, addSquareMaven, resolveOptions, setAndroidManifest, setEntitlements, setInfoPlist } = require('./withSquareMobilePayments');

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

function makeXcodeProject(existing) {
  const target = { uuid: 'main-target' };
  const buildSettings = { PRODUCT_NAME: 'Starter' };
  const phases = existing ? { setup: existing } : {};
  return {
    phases,
    buildSettings,
    hash: { project: { objects: { PBXShellScriptBuildPhase: phases } } },
    getFirstTarget: () => target,
    pbxXCBuildConfigurationSection: () => ({ debug: { buildSettings } }),
    addBuildPhase(files, type, name, targetId, options) {
      assert.equal(type, 'PBXShellScriptBuildPhase');
      assert.equal(targetId, target.uuid);
      assert.equal(options.shellPath, '/bin/sh');
      assert.equal(phases.setup, undefined, 'must not create a second phase');
      phases.setup = { name: `"${name}"`, shellScript: `"${options.shellScript.replaceAll('"', '\\"')}"` };
    },
  };
}

test('Square setup phase updates generated projects without adding a duplicate', () => {
  const fresh = makeXcodeProject();
  addSetupPhase(fresh);
  const existing = makeXcodeProject({ name: `"${SETUP_PHASE_NAME}"`, shellScript: '"old script"' });
  addSetupPhase(existing);
  addSetupPhase(existing);
  assert.deepEqual(existing.phases, fresh.phases);
  assert.equal(existing.buildSettings.ENABLE_USER_SCRIPT_SANDBOXING, 'NO');
});

test('Square setup uses ad-hoc signing only for an unsigned simulator build without an identity', (t) => {
  const project = makeXcodeProject();
  addSetupPhase(project);
  // Unescape the node-xcode shellScript serialization, then execute the exact
  // generated phase in the same POSIX shell Xcode uses.
  const script = project.phases.setup.shellScript.slice(1, -1).replaceAll('\\"', '"');
  const dir = mkdtempSync(join(tmpdir(), 'Square setup '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const framework = join(dir, 'Starter.app/Frameworks/SquareMobilePaymentsSDK.framework');
  const call = join(dir, 'setup-call');
  const simulate = (overrides = {}) => spawnSync('/bin/sh', ['-c', script], {
    encoding: 'utf8',
    env: {
      BUILT_PRODUCTS_DIR: dir,
      FRAMEWORKS_FOLDER_PATH: 'Starter.app/Frameworks',
      PLATFORM_NAME: 'iphonesimulator',
      CODE_SIGNING_ALLOWED: 'NO',
      ACTION: 'build',
      EXPANDED_CODE_SIGN_IDENTITY: '',
      SQUARE_SETUP_TEST_LOG: call,
      ...overrides,
    },
  });
  assert.equal(simulate().status, 0, 'missing framework is an intentional no-op');
  assert.throws(() => readFileSync(call), { code: 'ENOENT' });

  mkdirSync(framework, { recursive: true });
  writeFileSync(join(framework, 'setup'), '#!/bin/sh\nprintf "%s" "$EXPANDED_CODE_SIGN_IDENTITY" > "$SQUARE_SETUP_TEST_LOG"\nexit "${TEST_EXIT:-0}"\n', { mode: 0o755 });
  for (const [label, env, identity] of [
    ['unsigned simulator', {}, '-'],
    ['signed simulator', { CODE_SIGNING_ALLOWED: 'YES', EXPANDED_CODE_SIGN_IDENTITY: 'Sim cert' }, 'Sim cert'],
    ['signing requested without identity', { CODE_SIGNING_ALLOWED: 'YES' }, ''],
    ['unsigned but explicit identity', { EXPANDED_CODE_SIGN_IDENTITY: 'Keep me' }, 'Keep me'],
    ['signed device release', { PLATFORM_NAME: 'iphoneos', CONFIGURATION: 'Release', CODE_SIGNING_ALLOWED: 'YES', EXPANDED_CODE_SIGN_IDENTITY: 'Distribution cert' }, 'Distribution cert'],
    ['unsigned device', { PLATFORM_NAME: 'iphoneos' }, ''],
    ['archive', { ACTION: 'install' }, ''],
  ]) {
    assert.equal(simulate(env).status, 0, label);
    assert.equal(readFileSync(call, 'utf8'), identity, label);
  }
  assert.equal(simulate({ TEST_EXIT: '7' }).status, 7, 'do not swallow failures in Square setup');
});

test('Podfile fixups are added once, inside an existing post_integrate hook or a new one', () => {
  const podfile = "target 'Starter' do\n  post_install do |installer|\n  end\nend\n";
  const patched = addPodfileFixups(podfile);
  assert.equal(addPodfileFixups(patched), patched);
  assert.equal(patched.match(/^post_integrate do \|installer\|$/gm).length, 1);
  assert.match(patched, /phase\.name == 'Square Mobile Payments SDK setup'/);
  const existing = addPodfileFixups("post_integrate do |installer|\n  puts 'mine'\nend\n");
  assert.equal(existing.match(/post_integrate do/g).length, 1);
  assert.match(existing, /# @generated end square-mobile-payments-cocoapods\n  puts 'mine'\nend\n$/);
  assert.throws(() => addPodfileFixups('post_integrate do |i|\nend\n'), /installer/);
});

test('Podfile fixups make the embed strip writable and move Square setup after the embed phase', (t) => {
  if (spawnSync('ruby', ['-v']).status !== 0) return t.skip('ruby is not installed');
  const dir = mkdtempSync(join(tmpdir(), 'Square pods '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const support = join(dir, 'Pods/Target Support Files/Pods-Starter');
  mkdirSync(support, { recursive: true });
  const script = join(support, 'Pods-Starter-frameworks.sh');
  writeFileSync(script, 'strip_invalid_archs() {\n  binary="$1"\n  warn_missing_arch=${2:-true}\n}\n');
  writeFileSync(join(dir, 'Podfile'), addPodfileFixups(''));
  const harness = [
    'Phase = Struct.new(:name); Target = Struct.new(:build_phases)',
    'class Project; attr_reader :native_targets, :saves; def initialize(t); @native_targets = t; @saves = 0; end; def save; @saves += 1; end; end',
    "phases = ['Bundle', 'Square Mobile Payments SDK setup', 'Upload Debug Symbols to Sentry', '[CP] Embed Pods Frameworks', '[CP] Copy Pods Resources'].map { |n| Phase.new(n) }",
    'project = Project.new([Target.new(phases)])',
    'installer = Struct.new(:sandbox, :aggregate_targets).new(Struct.new(:root).new(ARGV[0]), [Struct.new(:user_project).new(project)])',
    "module Pod; module UI; def self.warn(m); abort(m); end; end; end",
    "body = File.read(ARGV[1])[/# @generated begin.*?\\n(.*)  # @generated end/m, 1]",
    '2.times { eval(body) }',
    "puts phases.map(&:name).join('|'), project.saves",
  ].join('\n');
  const run = spawnSync('ruby', ['-e', harness, join(dir, 'Pods'), join(dir, 'Podfile')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, 'Bundle|Upload Debug Symbols to Sentry|[CP] Embed Pods Frameworks|Square Mobile Payments SDK setup|[CP] Copy Pods Resources\n1\n');
  const patched = readFileSync(script, 'utf8');
  assert.equal(patched.match(/chmod -R u\+w "\$\(dirname "\$binary"\)"/g).length, 1);
  assert.equal(spawnSync('/bin/sh', ['-n', script]).status, 0);
});
