const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const withPods = require('./withNitroV1Pods');

test('prebuild pins both RevenueCat dependency pairs once inside the app target', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-pods-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, 'Podfile');
  fs.writeFileSync(file, "target 'Atelier' do\n  use_react_native!(config)\nend\n");
  const config = withPods({ name: 'Atelier', slug: 'atelier' });
  const generate = () => config.mods.ios.dangerous({
    ...config,
    modRequest: { platformProjectRoot: root, nextMod: async (c) => c },
  });
  await generate();
  const result = fs.readFileSync(file, 'utf8');
  await generate();
  assert.equal(fs.readFileSync(file, 'utf8'), result);
  for (const pod of ['RevenueCat', 'RevenueCatUI', 'PurchasesHybridCommon', 'PurchasesHybridCommonUI']) {
    const index = result.indexOf(`pod '${pod}'`);
    assert.ok(index > result.indexOf('target') && index < result.indexOf('use_react_native!'));
  }
  assert.equal(result.match(/:commit => '[a-f0-9]{40}'/g)?.length, 2);
});
