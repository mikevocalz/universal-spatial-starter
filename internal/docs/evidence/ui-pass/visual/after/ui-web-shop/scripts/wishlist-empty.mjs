// Signed in with nothing saved: a fresh customer account made through the
// Better Auth sign-up endpoint, then /wishlist at 390 and 1440, light and dark.
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const email = `ui-w3shop-empty-${randomBytes(4).toString('hex')}@atelier.local`;
const password = randomBytes(18).toString('base64url');
const browser = await chromium.launch();
const results = [];
for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) {
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  const path = results.length === 0 ? 'sign-up' : 'sign-in';
  const response = await context.request.post(`${base}/payload-api/auth/${path}/email`, {
    headers: { origin: base, 'content-type': 'application/json' },
    data: path === 'sign-up' ? { email, password, name: 'Empty wishlist' } : { email, password },
  });
  const page = await context.newPage();
  await page.goto(`${base}/wishlist`, { waitUntil: 'load' });
  await page.getByText('Nothing saved yet').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/wishlist-empty--${width}--${scheme}.png`, fullPage: true });
  results.push({ shot: `wishlist-empty--${width}--${scheme}`, auth: path, status: response.status() });
  await context.close();
}
await browser.close();
console.log(JSON.stringify({ account: 'fresh customer, address and password not recorded', results }, null, 1));
