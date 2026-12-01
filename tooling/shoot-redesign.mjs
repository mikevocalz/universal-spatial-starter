#!/usr/bin/env node
// Captures the redesigned storefront (R13) on a production `next start`:
// home, collection, product page and bag at 320, 360, 390, 720, 820 and
// 1440, light and dark, plus every designed state, into
// docs/evidence/REDESIGN/round2/. States come from the labs route
// /labs/states/<screen>/<state> (build with ATELIER_LABS=1) and from the real
// routes with the browser's requests to Medusa answered here.
//
//   node tooling/shoot-redesign.mjs --web http://localhost:3310 [--out docs/evidence/REDESIGN/round2] [--only home,product] [--widths 390,1440] [--themes light]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i > -1 ? argv[i + 1] : fallback;
};
const web = arg('web', 'http://localhost:3310').replace(/\/$/, '');
const out = path.resolve(arg('out', 'docs/evidence/REDESIGN/round2'));
const only = arg('only', '')?.split(',').filter(Boolean);
const widths = arg('widths', '320,360,390,720,820,1440').split(',').map(Number);
const themes = arg('themes', 'light,dark').split(',');
const medusa = /localhost:9150\/store\//;

const heightFor = (w) => (w <= 420 ? 844 : w <= 900 ? 1180 : 900);

/** Puts one product in the bag through the store's own Add to bag, so the bag holds a real Medusa cart. */
async function fillBag(page, handle, material) {
  await page.goto(`${web}/products/${handle}?material=${material}`, { waitUntil: 'networkidle' });
  const add = page.getByRole('button', { name: /add to bag/i }).first();
  await add.waitFor();
  await page.waitForTimeout(800);
  await add.click();
  await page.getByText(/added to your bag/i).first().waitFor({ timeout: 15000 });
}

const shots = [];
function plan(name, fn, { full = true } = {}) {
  if (only.length && !only.some((o) => name.startsWith(o))) return;
  shots.push({ name, fn, full });
}

// The four screens.
plan('home', (page) => page.goto(`${web}/`, { waitUntil: 'networkidle' }));
plan('collection', (page) => page.goto(`${web}/collections/soft-forms`, { waitUntil: 'networkidle' }));
plan('product', (page) => page.goto(`${web}/products/arc-sofa?material=sage-wool`, { waitUntil: 'networkidle' }));
plan('bag', async (page) => {
  await fillBag(page, 'arc-sofa', 'sage-wool');
  await fillBag(page, 'solace-swivel-chair', 'cognac-leather');
  await page.goto(`${web}/bag`, { waitUntil: 'networkidle' });
  await page.getByRole('list').first().waitFor();
});

// States: loading, error, offline, not found, empty, out of stock or no price.
for (const screen of ['home', 'collection', 'product']) {
  plan(`${screen}-state-loading`, (page) => page.goto(`${web}/labs/states/${screen}/loading`, { waitUntil: 'networkidle' }), { full: false });
  plan(`${screen}-state-error`, async (page) => {
    await page.route(medusa, (r) => r.abort());
    await page.goto(`${web}/labs/states/${screen}/error`, { waitUntil: 'networkidle' });
  }, { full: false });
  plan(`${screen}-state-offline`, async (page, context) => {
    await page.route(medusa, (r) => r.abort());
    await page.goto(`${web}/labs/states/${screen}/error`, { waitUntil: 'networkidle' });
    await context.setOffline(true);
    await page.waitForTimeout(300);
  }, { full: false });
}
plan('home-state-unpublished', (page) => page.goto(`${web}/labs/states/home/missing`, { waitUntil: 'networkidle' }), { full: false });
plan('product-state-not-found', (page) => page.goto(`${web}/products/no-such-piece`, { waitUntil: 'networkidle' }), { full: false });
plan('collection-state-not-found', (page) => page.goto(`${web}/collections/no-such-collection`, { waitUntil: 'networkidle' }), { full: false });
plan('collection-state-empty-filter', (page) => page.goto(`${web}/collections/soft-forms?material=walnut`, { waitUntil: 'networkidle' }), { full: false });
plan('home-state-filter', async (page) => {
  await page.goto(`${web}/?material=cognac-leather`, { waitUntil: 'networkidle' });
  await page.locator('#home-index').scrollIntoViewIfNeeded();
}, { full: false });
// Out of stock and no price: Medusa's answer to the browser's product read, edited.
for (const [state, edit] of [
  ['sold-out', (v) => ({ ...v, manage_inventory: true, allow_backorder: false, inventory_quantity: 0 })],
  ['no-price', (v) => ({ ...v, calculated_price: null })],
]) {
  plan(`product-state-${state}`, async (page) => {
    await page.route(/localhost:9150\/store\/products\?/, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      for (const product of body.products ?? []) product.variants = (product.variants ?? []).map(edit);
      await route.fulfill({ response, json: body });
    });
    await page.goto(`${web}/products/arc-sofa?material=sage-wool`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
  }, { full: false });
}
plan('bag-state-empty', (page) => page.goto(`${web}/bag`, { waitUntil: 'networkidle' }), { full: false });
plan('bag-state-loading', async (page) => {
  await fillBag(page, 'arc-sofa', 'sage-wool');
  await page.route(/localhost:9150\/store\/carts/, () => new Promise(() => {}));
  await page.goto(`${web}/bag`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
}, { full: false });
plan('bag-state-error', async (page) => {
  await fillBag(page, 'arc-sofa', 'sage-wool');
  await page.route(/localhost:9150\/store\/carts/, (r) => r.fulfill({ status: 500, json: { message: 'down' } }));
  await page.goto(`${web}/bag`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}, { full: false });
plan('bag-state-offline', async (page, context) => {
  await fillBag(page, 'arc-sofa', 'sage-wool');
  await page.goto(`${web}/bag`, { waitUntil: 'networkidle' });
  await page.getByRole('list').first().waitFor();
  await context.setOffline(true);
  await page.waitForTimeout(400);
}, { full: false });
plan('bag-state-unavailable', async (page) => {
  await fillBag(page, 'arc-sofa', 'sage-wool');
  await page.route(/localhost:9150\/store\/carts\//, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.cart?.items?.[0]) body.cart.items[0] = { ...body.cart.items[0], variant_id: null };
    await route.fulfill({ response, json: body });
  });
  await page.goto(`${web}/bag`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}, { full: false });

const browser = await chromium.launch();
const report = [];
try {
  for (const theme of themes) {
    for (const width of widths) {
      for (const shot of shots) {
        const context = await browser.newContext({ viewport: { width, height: heightFor(width) }, deviceScaleFactor: width <= 420 ? 2 : 1, colorScheme: theme, reducedMotion: 'reduce' });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
        const dir = path.join(out, shot.name);
        mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${width}-${theme}.png`);
        try {
          await shot.fn(page, context);
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(500);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          await page.screenshot({ path: file, fullPage: shot.full });
          report.push({ shot: shot.name, width, theme, file: path.relative(process.cwd(), file), overflowX: overflow, errors });
          console.log(`${overflow > 0 ? 'WARN' : 'ok  '} ${shot.name} ${width} ${theme}${overflow > 0 ? ` horizontal overflow ${overflow}px` : ''}${errors.length ? ` errors: ${errors.join(' | ')}` : ''}`);
        } catch (error) {
          report.push({ shot: shot.name, width, theme, failed: String(error.message).slice(0, 300) });
          console.log(`FAIL ${shot.name} ${width} ${theme}: ${String(error.message).split('\n')[0]}`);
        } finally {
          await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
writeFileSync(path.join(out, `shoot-report${only.length ? `-${only.join('_')}` : ''}.json`), JSON.stringify(report, null, 1));
const failed = report.filter((r) => r.failed || r.overflowX > 0);
console.log(JSON.stringify({ total: report.length, failed: failed.length }));
process.exit(failed.length ? 1 : 0);
