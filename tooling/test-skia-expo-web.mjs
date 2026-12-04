// Strict smoke test of the actual exported Expo web bundle (not a mocked Skia module).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';

const uiRequire = createRequire(resolve('packages/ui/package.json'));
const { version: skiaVersion } = uiRequire('skia-wasm/package.json');
const expectedAssetPrefix = `/skia-wasm/${skiaVersion}/`;

const root = resolve('apps/mobile/dist-web-ci');
const output = resolve('skia-browser-evidence');
mkdirSync(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = resolve(root, '.' + path);
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || !statSync(file).isFile()) {
    // Expo's web.output is "single"; deep links use index.html. Never
    // substitute HTML for a missing WASM/module or other asset.
    if (extname(path)) { res.writeHead(404).end(); return; }
    file = resolve(root, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
let browser;
try {
  // Use Chromium's own VulkanSwiftShader pixel-test configuration on
  // GPU-less Linux. ANGLE, the compositor, and Dawn must use a coherent
  // backend: mixing lavapipe compositing and SwiftShader WebGPU yielded a
  // live device but a blank canvas. See Chromium's gpu_tests/pixel_test_pages.py.
  const ci = process.env.CI === 'true';
  browser = await chromium.launch({ headless: !ci, args: ci ? [
    '--enable-unsafe-webgpu', '--enable-features=Vulkan',
    '--use-angle=swiftshader', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader',
    '--disable-vulkan-surface', '--enable-logging=stderr',
  ] : ['--enable-unsafe-webgpu'] });
  console.log('Browser:', browser.version(), 'headed CI:', ci);
  const cdp = await browser.newBrowserCDPSession();
  const gpu = await cdp.send('SystemInfo.getInfo');
  console.log('Chromium GPU:', JSON.stringify(gpu.gpu));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const failures = [];
  for (const mode of ['webgpu', 'fallback']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const responses = new Map();
    const assetRequests = new Set();
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/skia-wasm/')) assetRequests.add(path);
    });
    const errors = [];
    let adapterInfo = null;
    page.on('response', (response) => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith('/skia-wasm/')) responses.set(path, response.status());
    });
    page.on('pageerror', (error) => { errors.push(error.message); console.error(mode, error.stack ?? error.message); });
    page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) console.log(mode, 'main frame navigated:', frame.url()); });
    page.on('requestfailed', (request) => console.log(mode, 'request failed', request.url(), request.failure()?.errorText));
    page.on('console', (message) => {
      const value = message.text();
      if (value.startsWith('Skia actual GPU adapter: ')) adapterInfo = JSON.parse(value.slice('Skia actual GPU adapter: '.length));
      if (message.type() === 'error' || message.type() === 'warning') console.log(mode, message.type(), value);
    });
    if (mode === 'fallback') await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true }));
    else await page.addInitScript(() => {
      // Trace genuine GPU lifetimes without altering requests, devices or rendering.
      // Distinguish a route/React canvas replacement from a lost GPU device.
      let previous = null;
      new MutationObserver(() => {
        const current = document.querySelector('canvas[data-renderer="skia-wasm"]');
        if (current !== previous) {
          console.warn('Skia canvas DOM changed:', previous ? 'old canvas' : 'none', current ? 'new canvas' : 'none', location.pathname);
          previous = current;
        }
      }).observe(document, { subtree: true, childList: true });
      if (typeof GPUDevice !== 'undefined') {
        const destroy = GPUDevice.prototype.destroy;
        GPUDevice.prototype.destroy = function () {
          console.warn('GPUDevice.destroy called', this.label, new Error().stack);
          return destroy.call(this);
        };
      }
      if (typeof GPUAdapter !== 'undefined') {
        const requestDevice = GPUAdapter.prototype.requestDevice;
        GPUAdapter.prototype.requestDevice = async function (...args) {
          const device = await requestDevice.apply(this, args);
          console.warn('GPUDevice acquired', device.label, this.info.vendor, this.info.architecture);
          if (device.label === 'skia-wasm') console.warn('Skia actual GPU adapter: ' + JSON.stringify({ vendor: this.info.vendor, architecture: this.info.architecture, device: this.info.device, description: this.info.description, isFallbackAdapter: this.info.isFallbackAdapter }));
          void device.lost.then(info => console.warn('GPUDevice lost', device.label, info.reason, info.message));
          return device;
        };
      }
    });
    try {
      await page.goto(origin + '/immersive', { waitUntil: 'domcontentloaded' });
      const stage = page.getByRole('region', { name: 'Orbit stage' });
      await stage.waitFor({ state: 'visible', timeout: 60000 });
      const canvas = stage.locator('canvas[data-renderer="skia-wasm"]');
      const fallback = stage.getByTestId('skia-orbit-fallback');
      if (mode === 'webgpu') {
        // Observe the adapter that actually owns Skia's device rather than
        // issuing a concurrent second requestAdapter while it initializes.
        await stage.locator('canvas[data-renderer="skia-wasm"][data-status="running"]').waitFor({ state: 'visible', timeout: 60000 });
        assert.ok(adapterInfo, 'Skia must acquire a real WebGPU adapter and device');
        console.log('WebGPU adapter:', JSON.stringify(adapterInfo));
        assert.equal(await fallback.count(), 0, 'WebGPU must not display the fallback');
        // The orange orbiting body is unique to the actual Skia scene. Count
        // rendered orange pixels in the screenshot rather than trusting a
        // "running" attribute that may be set before the first flush.
        let orange = 0;
        for (let attempt = 0; attempt < 20 && orange < 30; attempt++) {
          const png = await canvas.screenshot({ path: resolve(output, 'webgpu.png'), timeout: 5000 });
          orange = await page.evaluate(async (url) => {
            const image = new Image(); image.src = url; await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width; canvas.height = image.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let count = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] > 220 && pixels[i+1] > 90 && pixels[i+1] < 160 && pixels[i+2] < 45 && pixels[i+3] > 200) count++;
            }
            return count;
          }, 'data:image/png;base64,' + png.toString('base64'));
          if (orange < 30) await page.waitForTimeout(250);
        }
        assert.ok(orange >= 30, 'Expected Skia orbit orange pixels, got ' + orange);
        for (const asset of ['index.js', 'skia-wasm.js', 'skia-wasm.wasm']) assert.equal(responses.get(expectedAssetPrefix + asset), 200, expectedAssetPrefix + asset + ' was not successfully served');
        assert.ok([...assetRequests].every((path) => path.startsWith(expectedAssetPrefix)), 'Stale Skia version requested: ' + [...assetRequests].join(', '));
        console.log('WebGPU orbit pixel count:', orange, 'asset responses:', Object.fromEntries(responses));
      } else {
        assert.equal(await page.evaluate(() => Boolean(navigator.gpu)), false);
        await fallback.waitFor({ state: 'visible', timeout: 60000 });
        await canvas.waitFor({ state: 'detached', timeout: 60000 });
        assert.equal(assetRequests.size, 0, 'No Skia asset requests should start without WebGPU');
        assert.equal(responses.size, 0, 'No Skia assets should load without WebGPU');
        await stage.screenshot({ path: resolve(output, 'fallback.png') });
        console.log('No-WebGPU fallback rendered without fetching Skia assets.');
      }
      assert.deepEqual(errors, [], mode + ' unexpected page errors');
    } catch (error) {
      failures.push(error);
      console.error(mode, error);
      try {
        const after = await cdp.send('SystemInfo.getInfo');
        console.error(mode, 'GPU after failure:', JSON.stringify({ devices: after.gpu.devices, featureStatus: after.gpu.featureStatus, processCrashCount: after.gpu.auxAttributes?.processCrashCount }));
      } catch (diagnosticError) { console.error('GPU diagnostics unavailable:', diagnosticError); }
    } finally {
      await page.screenshot({ path: resolve(output, mode + '-page.png'), fullPage: true }).catch(() => {});
      await page.close();
    }
  }
  if (failures.length) throw new AggregateError(failures, 'Skia browser verification failed');
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
