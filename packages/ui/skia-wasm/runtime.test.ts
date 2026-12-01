import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { SKIA_WASM_VERSION, SkiaWasmUnavailable, hasWebGpu, skiaWasmAssetUrls, skiaWasmModuleUrl, startSkiaWasm, surfacePixelRatio } from './runtime.ts';

test('the asset version matches the installed skia-wasm', () => {
  const manifest = createRequire(import.meta.url).resolve('skia-wasm/package.json');
  assert.equal(JSON.parse(readFileSync(manifest, 'utf8')).version, SKIA_WASM_VERSION);
});

test('the module URL points into the versioned asset folder', () => {
  assert.equal(skiaWasmModuleUrl(), `/skia-wasm/${SKIA_WASM_VERSION}/skia-wasm.js`);
  assert.equal(skiaWasmModuleUrl('/sb'), `/sb/${SKIA_WASM_VERSION}/skia-wasm.js`);
});

test('library and module resolve in the same versioned asset directory, independent of bundle URL', () => {
  assert.deepEqual(skiaWasmAssetUrls(skiaWasmModuleUrl(), 'https://starter.test/products/arc'), {
    library: `https://starter.test/skia-wasm/${SKIA_WASM_VERSION}/index.js`,
    module: `https://starter.test/skia-wasm/${SKIA_WASM_VERSION}/skia-wasm.js`,
  });
  assert.deepEqual(skiaWasmAssetUrls(skiaWasmModuleUrl('/preview/skia-wasm'), 'https://starter.test/preview/'), {
    library: `https://starter.test/preview/skia-wasm/${SKIA_WASM_VERSION}/index.js`,
    module: `https://starter.test/preview/skia-wasm/${SKIA_WASM_VERSION}/skia-wasm.js`,
  });
});

test('pixel ratio follows the screen, capped by maxPixelRatio', () => {
  assert.equal(surfacePixelRatio(400, 300, 3, 2, 8192), 2);
  assert.equal(surfacePixelRatio(400, 300, 1.5, 2, 8192), 1.5);
  assert.equal(surfacePixelRatio(400, 300, 0, 2, 8192), 1);
});

test('pixel ratio keeps the backing texture inside the device limit', () => {
  assert.equal(surfacePixelRatio(5000, 1000, 2, 2, 8192), 8192 / 5000);
  assert.ok(5000 * surfacePixelRatio(5000, 1000, 2, 2, 8192) <= 8192);
});

test('without navigator.gpu there is no WebGPU and start fails with no-webgpu', async () => {
  assert.equal(hasWebGpu(), false);
  await assert.rejects(
    startSkiaWasm({ canvas: {} as HTMLCanvasElement, device: 'own', moduleUrl: skiaWasmModuleUrl() }),
    (error: unknown) => error instanceof SkiaWasmUnavailable && error.reason === 'no-webgpu',
  );
});
