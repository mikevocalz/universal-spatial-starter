// Exercise the signed-in Payload UI. Only the staged-upload HTTP boundary is a fixture.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { chromium } from 'playwright';

const origin = 'http://localhost:5174';
const password = process.env.TEST_ADMIN_PASSWORD;
assert.ok(password, 'Run against the disposable CMS and its test-only seeded admin.');
const until = Date.now() + 120_000;
let ready = false;
while (!ready && Date.now() < until) {
  try {
    ready = (await fetch(origin + '/admin/login', { signal: AbortSignal.timeout(8_000) })).ok;
  } catch {
    // Vite compiles the login page on the first request.
  }
  if (!ready) await setTimeout(1_000);
}
assert.ok(ready, 'Local CMS did not become ready');

const chunkBytes = 4 * 1024 * 1024;
const bytes = Buffer.alloc(chunkBytes + 12);
bytes.write('glTF');
bytes.writeUInt32LE(2, 4);
bytes.writeUInt32LE(bytes.length, 8);
const file = { name: 'resume-fixture.glb', mimeType: 'model/gltf-binary', buffer: bytes };
const token = 'fixture.' + 'x'.repeat(43);
const seen = { start: 0, parts: [0, 0], complete: 0 };
let interrupted;
const reachedSecondPart = new Promise(resolve => { interrupted = resolve; });
let dropConnection = true;

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 430, height: 850 } });
  await context.route(/\/payload-api\/spatial-models\/uploads(?:\/[^?]*)?$/, async route => {
    const path = new URL(route.request().url()).pathname;
    const base = '/payload-api/spatial-models/uploads';
    const method = route.request().method();
    if (method === 'POST' && path === base) {
      seen.start++;
      await route.fulfill({ json: { token, chunkBytes, chunks: 2 } });
      return;
    }
    for (const part of [0, 1]) {
      if (method !== 'PUT' || path !== base + '/' + token + '/' + part) continue;
      seen.parts[part]++;
      if (part === 1 && dropConnection) {
        interrupted();
        return; // Leave the request in flight. Closing the tab aborts it.
      }
      await route.fulfill({ json: { received: part } });
      return;
    }
    if (method === 'POST' && path === base + '/' + token + '/complete') {
      seen.complete++;
      await route.fulfill({ json: { id: 42 } });
      return;
    }
    await route.fulfill({ status: 400, json: { errors: [{ message: 'Unexpected staged-upload request' }] } });
  });

  const first = await context.newPage();
  await first.goto(origin + '/admin/login');
  await first.locator('input[type=email]').fill('upload-fixture@atelier.test');
  await first.locator('input[type=password]').fill(password);
  await first.getByRole('button', { name: 'Sign In', exact: true }).click();
  await first.waitForURL(url => !url.pathname.includes('/login'));

  const collection = origin + '/admin/collections/spatial-models';
  const picker = page => page.getByLabel('Choose GLB file', { exact: true });
  const choose = async page => {
    await page.waitForFunction(() => [...document.querySelectorAll('input[type=file]')].some(input => !input.disabled));
    await picker(page).setInputFiles(file);
  };
  await first.goto(collection);
  await choose(first);
  await Promise.race([
    reachedSecondPart,
    setTimeout(15_000, null, { ref: false }).then(() => { throw new Error('Initial upload did not start its second part'); }),
  ]);
  const second = await context.newPage();
  await second.goto(collection);
  await second.getByText('Choose the same GLB to resume from the last uploaded part.').waitFor();
  await choose(second);
  await second.getByText('This transfer is open in another tab. Retry after it finishes.').waitFor();

  await first.close();
  dropConnection = false;
  // Open a new tab instead of reusing the original JS instance or its session storage.
  const reopened = await context.newPage();
  await reopened.goto(collection);
  await reopened.getByText('Choose the same GLB to resume from the last uploaded part.').waitFor();
  await choose(reopened);
  await reopened.getByRole('link', { name: 'Open model in review' }).waitFor();
  assert.deepEqual(seen, { start: 1, parts: [1, 2], complete: 1 });
  await reopened.screenshot({ path: join(process.env.RUNNER_TEMP ?? '/tmp', 'admin-upload-resume.png') });
  console.log('Authenticated CMS resumed in a new tab, skipped the acknowledged part, and saved exactly once.');
} finally {
  await browser.close();
}
