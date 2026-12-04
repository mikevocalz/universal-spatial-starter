import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { createSystemHaptics } from './system-haptics.ts';

test('kit haptics retain the pinned Pulsar preset effects and lazily resolve the native binding', () => {
  const require = createRequire(import.meta.url);
  const packageRoot = dirname(require.resolve('react-native-pulsar/package.json'));
  const source = (file: string) => readFileSync(join(packageRoot, file), 'utf8');
  const presets = source('src/Presets.ts');
  assert.match(source('src/NativeRNPulsar.ts'), /getEnforcing<Spec>\('RNPulsar'\)/);
  assert.match(source('ios/Haptics.mm'), /@implementation RNPulsar[\s\S]*?\)Pulsar_play:/);
  const android = source('android/src/main/java/com/swmansion/pulsar/reactnative/PulsarModule.kt');
  assert.match(android, /NAME = "RNPulsar"/);
  assert.match(android, /override fun Pulsar_play\(/);
  const expected = ['impactLight', 'notificationSuccess', 'notificationWarning', 'selection'].map((key) => {
    const effect = new RegExp(`\\b${key}:\\s*\\(\\)\\s*=>\\s*\\{[^}]*Pulsar\\.Pulsar_play\\('([^']+)'\\)`).exec(presets)?.[1];
    assert.ok(effect, `Missing Pulsar effect for ${key}`);
    return effect;
  });
  let reads = 0;
  const played: string[] = [];
  const nativePlayer = {
    Pulsar_play(name: string) {
      assert.equal(this, nativePlayer, 'preserves the native method receiver');
      played.push(name);
    },
  };
  const kit = createSystemHaptics(() => {
    reads += 1;
    return nativePlayer;
  }, () => assert.fail('Pulsar is linked'));
  assert.equal(reads, 0);
  kit.tap();
  kit.success();
  kit.warning();
  kit.selection();
  assert.deepEqual(played, expected);
  assert.equal(reads, 1);
});

test('missing or throwing native lookup warns once and never breaks a press', () => {
  const error = new Error('Not linked');
  for (const missing of [() => null, () => { throw error; }]) {
    const warnings: unknown[] = [];
    const kit = createSystemHaptics(missing, (warning) => warnings.push(warning));
    assert.doesNotThrow(kit.tap);
    assert.doesNotThrow(kit.success);
    assert.equal(warnings.length, 1);
  }
});

test('a native haptic failure does not interrupt the action', () => {
  const kit = createSystemHaptics(() => ({
    Pulsar_play() { throw new Error('Engine unavailable'); },
  }), () => assert.fail('The native module was found'));
  assert.doesNotThrow(kit.selection);
});
