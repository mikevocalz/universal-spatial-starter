const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const origin = process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';
const routes = [
  ['/products/arc-sofa/configure', /No 3D model yet/],
  ['/showroom/soft-forms-living-room', /Soft Forms Living Room/],
  ['/spaces/99999', /Sign in to keep your rooms/],
  ['/spaces', /^Studio$/],
  ['/wishlist', /^Saved$/],
  ['/inbox/qa-sample', /Sign in to read this conversation/],
  ['/consultations/qa-sample/call', /Video call/],
  ['/labs/directions/index', /Start with the material/],
  ['/labs/directions/index/bag', /Your bag/],
  ['/labs/directions/index/products/arc-sofa', /Arc Modular Sofa/],
];

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await page.goto(origin + '/home');
    const consent = page.locator('[data-ph-no-capture][aria-labelledby="consent-prompt-heading"]');
    await consent.getByRole('button', { name: "Don't share" }).click();
    await consent.waitFor({ state: 'hidden' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (event) => {
      if (event.type() === 'error' && event.text().includes('encountered URL data')) errors.push(event.text());
    });
    for (const [route, heading] of routes) {
      await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
      await page.getByRole('main').getByRole('heading', { name: heading }).first().waitFor();
      assert.equal(await page.getByRole('main').count(), 1, route);
    }
    for (const path of ['/missing-storefront-route', '/blog/missing-storefront-article']) {
      await page.goto(origin + path);
      await page.getByRole('heading', { level: 1, name: 'This page is not here' }).waitFor();
      assert.equal(await page.getByRole('main').count(), 1, path + ' should own one main landmark');
    }
    await page.goto(origin + '/checkout/confirm-order');
    await page.getByRole('heading', { name: 'No recent order on this device' }).waitFor();
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Order confirmation');
    await page.goto(origin + '/account/membership/plans');
    await page.getByRole('heading', { level: 1, name: 'Studio+' }).waitFor();
    await page.getByText('New web subscriptions are not available yet.').waitFor();
    assert.equal(await page.getByText('Placeholder', { exact: true }).count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: eight dynamic route families rendered without prior URL-data errors, dock consent dismissed, order without a receipt stays neutral, and web plan avoids unapproved legal placeholders.');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
