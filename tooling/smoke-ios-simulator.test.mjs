import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const script = fileURLToPath(new URL('./smoke-ios-simulator.sh', import.meta.url));

function run(t, options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'atelier-ios-smoke-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const products = join(root, 'products');
  const app = join(products, 'Atelier.app');
  const logs = join(root, 'logs');
  const bin = join(root, 'bin');
  const calls = join(root, 'calls');
  mkdirSync(app, { recursive: true });
  mkdirSync(bin);
  writeFileSync(join(app, 'Atelier'), '', { mode: 0o755 });
  if (!options.noBundle) writeFileSync(join(app, 'main.jsbundle'), 'bundle');
  const runtime = (version, identifier) => ({ version, identifier: `com.apple.CoreSimulator.SimRuntime.iOS-${identifier}`, isAvailable: true });
  const type = (identifier, min, max, productFamily = 'iPhone') => ({
    identifier: `com.apple.CoreSimulator.SimDeviceType.${identifier}`, productFamily,
    minRuntimeVersionString: min, maxRuntimeVersionString: max,
  });
  const phone = type('phone', '27.1', '30.0');
  const duo = type('duo', '27.2', '30.0');
  writeFileSync(join(root, 'inventory'), JSON.stringify({
    runtimes: options.noRuntime ? [] : options.restricted ? [
      { ...runtime('27.2', '27-2-Duo'), supportedDeviceTypes: [duo] },
      { ...runtime('27.2', '27-2'), supportedDeviceTypes: [phone, duo] },
      { ...runtime('27.10', '27-10-Duo'), supportedDeviceTypes: [duo] },
    ] : [runtime('27.0', '27-0'), runtime('27.2', '27-2'), runtime('27.10', '27-10')],
    devicetypes: [type('old', '26.0', '27.0'), type('tablet', '26.0', '30.0', 'iPad'), phone, duo],
  }));
  const stub = (name, body) => writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o755 });
  stub('plutil', 'case "$2" in CFBundleIdentifier) echo dev.spatialstarter.app ;; CFBundleExecutable) echo Atelier ;; *) exit 1 ;; esac');
  stub('sleep', 'exit 0');
  stub('ps', options.crash ? 'exit 1' : 'echo "/sim/Application/Atelier.app/Atelier"');
  stub('xcrun', `
    echo "$*" >> "$SMOKE_TEST_ROOT/calls"
    case "$2" in
      list) cat "$SMOKE_TEST_ROOT/inventory" ;;
      create) echo simulator-uuid ;;
      launch) echo 'dev.spatialstarter.app: 1984' ;;
      io) touch "$5" ;;
    esac`);
  writeFileSync(calls, '');
  const result = spawnSync('bash', [script, products, logs], {
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, SMOKE_TEST_ROOT: root },
    encoding: 'utf8',
  });
  assert.ifError(result.error);
  return { ...result, calls: readFileSync(calls, 'utf8') };
}

test('installs, launches and cleans up on the newest compatible iPhone runtime', (t) => {
  const result = run(t);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.calls, /simctl create Atelier SwiftPM smoke com\.apple\.CoreSimulator\.SimDeviceType\.phone com\.apple\.CoreSimulator\.SimRuntime\.iOS-27-10/);
  assert.match(result.calls, /simctl install simulator-uuid/);
  assert.match(result.calls, /simctl launch simulator-uuid dev\.spatialstarter\.app/);
  assert.match(result.calls, /simctl io simulator-uuid screenshot/);
  assert.match(result.calls, /simctl delete simulator-uuid/);
});

test('reports an early process exit, captures diagnostics and deletes its simulator', (t) => {
  const result = run(t, { crash: true });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /did not survive launch/);
  assert.match(result.calls, /simctl spawn simulator-uuid log show/);
  assert.doesNotMatch(result.calls, /simctl io/);
  assert.match(result.calls, /simctl delete simulator-uuid/);
});

test('fails closed without an embedded bundle or compatible runtime', (t) => {
  const noBundle = run(t, { noBundle: true });
  assert.equal(noBundle.status, 1);
  assert.equal(noBundle.calls, '');
  assert.match(noBundle.stdout, /embedded JavaScript bundle/);
  const noRuntime = run(t, { noRuntime: true });
  assert.equal(noRuntime.status, 1);
  assert.match(noRuntime.stdout, /No available iOS runtime/);
  assert.doesNotMatch(noRuntime.calls, /simctl create/);
});


test('uses the runtime-specific supported device list over the global OS ranges', (t) => {
  const result = run(t, { restricted: true });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.calls, /simctl create Atelier SwiftPM smoke com\.apple\.CoreSimulator\.SimDeviceType\.duo com\.apple\.CoreSimulator\.SimRuntime\.iOS-27-10-Duo/);
});
