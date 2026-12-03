import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Run against a loopback web build. All CMS traffic is intercepted.
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) && base.protocol === 'http:');
const origin = base.origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE, headless: true });
const room = { slug:'proof-room', title:'Proof room', summary:'A synthetic room for verifying the room cards.', hero:{ starterAsset:'heroes/showroom-hero',alt:'Showroom fixture hero' }, pieces:[] };
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.route('**/payload-api/**', route => route.fulfill({ status: 200, json: null }));
  let response = { status: 200, json: { docs: [room] } };
  let release;
  const initial = new Promise(resolve => { release = resolve; });
  await page.route('**/payload-api/showroom-rooms?*', async route => {
    await initial;
    return route.fulfill(response);
  });
  assert.equal((await page.goto(origin + '/showroom')).status(), 200);
  await page.getByRole('heading', { level: 1, name: 'Showroom' }).waitFor();
  assert.ok(await page.locator('main [aria-busy=true]').count());
  release();
  await page.getByRole('heading', {name: 'Proof room'}).waitFor();
  assert.equal(await page.getByRole('link', {name:'Open Proof room', exact:true}).getAttribute('href'),'/showroom/proof-room');
  const image = page.getByRole('img', {name:'Showroom fixture hero'});
  await image.waitFor();
  await page.waitForFunction(() => [...document.images].some(img => img.alt === 'Showroom fixture hero' && img.complete && img.naturalWidth > 0), null, {timeout:10_000});
  response = { status: 200, json: { docs: [] } };
  await page.reload();
  await page.getByRole('heading', {name:'No rooms on show yet'}).waitFor();
  response = { status:502, json:{} };
  await page.reload();
  const retry = page.getByRole('button', {name:'Try again', exact:true});
  await retry.waitFor();
  response = { status:200, json:{docs:[room]} };
  await retry.click();
  await page.getByRole('heading', {name:'Proof room'}).waitFor();
  assert.deepEqual(errors, []);
  console.log('Showroom retains loading, loaded image/link, empty and failed/retry states.');
} finally {
  await browser.close();
}
