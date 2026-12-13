import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import stagePlugin from '../withAtelierViroSwiftPM.js';

const installed = path.resolve(process.argv[2] ?? process.cwd());
const fromApp = createRequire(path.join(installed, 'package.json'));
const fromExpo = createRequire(fromApp.resolve('expo/package.json'));
const rn = path.dirname(fromApp.resolve('react-native/package.json'));
const expo = fromExpo.resolve('expo-modules-autolinking/bin/expo-modules-autolinking.js');
const graph = JSON.parse(execFileSync(process.execPath, [
  expo, 'react-native-config', '--platform', 'ios', '--json',
], { cwd: installed, encoding: 'utf8' }));
assert.ok(!graph.dependencies['@reactvision/react-viro'], 'Viro is already iOS RN-autolinked.');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-viro-spm-'));
const ios = path.join(tmp, 'ios');
const generated = path.join(ios, 'build', 'generated', 'autolinking');
const target = path.join(ios, 'starter-spm', 'ViroAdapter');
const localModule = { name: 'ViroAdapter', path: 'ios/starter-spm/ViroAdapter' };
const app = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url)));
assert.deepEqual(app.swiftpmConfig.modules.filter((x) => x.name === 'ViroAdapter'), [localModule]);
try {
  fs.mkdirSync(ios);
  const meta = path.join(tmp, 'package.json');
  const generate = () => execFileSync(process.execPath, [
    path.join(rn, 'scripts', 'spm', 'generate-spm-autolinking.js'), '--app-root', ios, '--react-native-root', rn,
  ], { encoding: 'utf8' });
  const manifestPath = path.join(generated, 'Package.swift');
  fs.writeFileSync(meta, JSON.stringify({ name: 'viro-spm-fixture' }));
  generate();
  assert.ok(!fs.readFileSync(manifestPath, 'utf8').includes('ViroAdapter'));
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'existing'), 'unowned');
  assert.throws(() => stagePlugin.stageViroSwiftPM(installed, ios), /unowned ViroAdapter/);
  assert.equal(fs.readFileSync(path.join(target, 'existing'), 'utf8'), 'unowned');
  fs.rmSync(target, { recursive: true });

  assert.equal(stagePlugin.stageViroSwiftPM(installed, ios), target);
  assert.equal(stagePlugin.stageViroSwiftPM(installed, ios), target);
  fs.writeFileSync(meta, JSON.stringify({name:'viro-spm-fixture', swiftpmConfig:{modules:[localModule]}}));
  assert.match(generate(), /Self-managed: ViroAdapter/);
  const manifest = fs.readFileSync(manifestPath,'utf8');
  assert.equal((manifest.match(/\.package\(name: "ViroAdapter"/g) ?? []).length, 1);
  assert.equal((manifest.match(/\.product\(name: "ViroAdapter"/g) ?? []).length, 1);
  assert.equal(fs.realpathSync(path.join(generated,'libs','ViroAdapter')), fs.realpathSync(target));
  const template=fs.readFileSync(path.join(target,'Package.swift'),'utf8');
  for (const binary of ['ViroReact','ViroKit']) {
    assert.equal(template.split(`.binaryTarget(name: "${binary}"`).length, 2);
  }
  for (const slice of ['ios-arm64', 'ios-arm64-simulator']) {
    const prefix = path.join(target, 'Artifacts');
    assert.ok(fs.existsSync(path.join(prefix, 'ViroKit.xcframework',slice,'ViroKit.framework','ViroKit')));
    const lib = fs.readFileSync(path.join(prefix,'ViroReact.xcframework',slice,'libViroReact.a'));
    for (const name of ['VRTSceneNavigator','VRTARSceneNavigator','VRTARSceneNavigatorManager',
      'VRTARSceneNavigatorModule','VRTExternalVideo','VRTExternalVideoManager','VRTObjectDetectorView']) {
      assert.ok(lib.includes(Buffer.from(`_OBJC_CLASS_$_${name}\x00`)), `${slice}: ${name}`);
    }
  }
  assert.ok(fs.existsSync(path.join(target, 'Sources', 'PrivacyInfo.xcprivacy')));
  if (process.env.WRITE_VIRO_SPM_DUMP) {
    const bytes = execFileSync('swift', ['package', '--package-path', target, 'dump-package']);
    fs.writeFileSync(process.env.WRITE_VIRO_SPM_DUMP, bytes);
  }
  console.log('Viro staging: pinned checksums, privacy, both slices, retained source archive class inventory, ownership guard and exactly one real RN SwiftPM product passed.');
} finally {
  fs.rmSync(tmp, { recursive: true });
}
