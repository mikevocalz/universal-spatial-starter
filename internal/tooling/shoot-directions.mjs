// Captures the W1 direction routes at desktop 1440 and web 320 in a real
// browser (Playwright Chromium), into internal/docs/evidence/W1/directions/.
// The bag is captured in a realistic state: the script adds three pieces
// through the product pages' own Add to bag buttons first.
//
// Usage: node internal/tooling/shoot-directions.mjs [base URL, default http://localhost:3311]
//   Serve a production build with ATELIER_LABS=1 first (apps/web: pnpm build && pnpm start).
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const origin = process.argv[2] ?? 'http://localhost:3311';
const out = join(repo, 'internal/docs/evidence/W1/directions');
mkdirSync(out, { recursive: true });

// Plinth and Evening were struck in W1 and their routes removed; their
// captures stay in the evidence folder. Index is shot in both schemes.
const DIRECTIONS = ['index'];
const SCHEMES = ['light', 'dark'];
const WIDTHS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'web-320', width: 320, height: 640 },
];
const BAG = [
  ['arc-sofa', 'Sage wool'],
  ['halo-floor-lamp', null],
  ['form-lounge-chair', 'Cognac leather'],
];

const browser = await chromium.launch();
for (const direction of DIRECTIONS) {
  for (const scheme of SCHEMES) {
  for (const size of WIDTHS) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: scheme });
    const page = await context.newPage();
    const base = `${origin}/labs/directions/${direction}`;
    const shot = async (screen) => {
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      // Scroll the page once so lazy photos load, then let next/image swap
      // the blurred placeholders for the decoded photos.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForFunction(() => [...document.images].every((img) => img.complete || img.getClientRects().length === 0), null, { timeout: 15000 });
      await page.screenshot({ path: join(out, `${direction}-${screen}-${size.name}${scheme === 'dark' ? '-dark' : ''}.png`), fullPage: true });
    };

    await page.goto(base);
    await shot('home');

    for (const [slug, material] of BAG) {
      await page.goto(`${base}/products/${slug}`);
      if (material) await page.getByRole('radio', { name: new RegExp(`^${material}`) }).first().click();
      await page.getByRole('button', { name: 'Add to bag' }).click();
      await page.getByText('Added to your bag').waitFor();
      if (slug === 'arc-sofa') await shot('product');
    }

    await page.goto(`${base}/bag`);
    await page.getByText('3 pieces').waitFor();
    await shot('bag');
    await context.close();
    console.log(`${direction} ${scheme} ${size.name}: home, product, bag`);
  }
  }
}
await browser.close();
