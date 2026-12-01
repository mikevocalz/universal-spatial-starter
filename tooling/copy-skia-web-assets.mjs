import { access, cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const targets = [
  ['apps/web/package.json', 'apps/web/public/canvaskit'],
  ['apps/storybook/package.json', 'apps/storybook/public/canvaskit'],
  ['apps/mobile/package.json', 'apps/mobile/public/canvaskit'],
];

// Resolve canvaskit-wasm through react-native-skia (v3), so the copied
// CanvasKit is always the exact build Skia's web runtime was published with
// (canvaskit-wasm 0.41.1 for react-native-skia 3.13.1), never a stray copy an
// app happens to declare.
for (const [manifest, destination] of targets) {
  const appRequire = createRequire(join(root, manifest));
  let source;
  try {
    const skiaRequire = createRequire(appRequire.resolve('react-native-skia/package.json'));
    source = dirname(skiaRequire.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'));
    await access(source);
  } catch {
    continue;
  }

  const target = join(root, destination);
  await mkdir(target, { recursive: true });
  await cp(source, target, { recursive: true, force: true });
}

// skia-wasm (Skia Graphite on WebGPU) is resolved through @acme/ui, which
// imports its types. Its standalone ESM entry, Emscripten module and wasm go together into
// public/skia-wasm/<version>/ with the package's licenses. Other versions are
// removed, so a page never pairs a new library with an old module.
const uiRequire = createRequire(join(root, 'packages/ui/package.json'));
const skiaWasmManifest = uiRequire.resolve('skia-wasm/package.json');
const { version } = JSON.parse(await readFile(skiaWasmManifest, 'utf8'));
const skiaWasmFiles = [
  ['dist/lib/index.js', 'index.js'],
  ['dist/lib/skia-wasm.js', 'skia-wasm.js'],
  ['dist/lib/skia-wasm.wasm', 'skia-wasm.wasm'],
  ['dist/lib/THIRD_PARTY_LICENSES.txt', 'THIRD_PARTY_LICENSES.txt'],
  ['LICENSE.md', 'LICENSE.md'],
];

for (const [manifest] of targets) {
  const base = join(root, dirname(manifest), 'public/skia-wasm');
  const target = join(base, version);
  await mkdir(target, { recursive: true });
  for (const [from, to] of skiaWasmFiles) {
    await cp(join(dirname(skiaWasmManifest), from), join(target, to), { force: true });
  }
  for (const entry of await readdir(base)) {
    if (entry !== version) await rm(join(base, entry), { recursive: true, force: true });
  }
}
