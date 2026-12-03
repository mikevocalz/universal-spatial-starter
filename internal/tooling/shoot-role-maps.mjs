// Captures the three colour role maps (packages/theme/tokens.ts `roleMaps`)
// on the labs direction routes, Home, Product (arc-sofa) and Checkout, plus
// Home's material rail with a cloth selected and the focus ring on the next
// tile, at 390 and 1440, light and dark, in Playwright Chromium, into
// internal/docs/evidence/ui-pass/visual/w1-directions/. These are browser renders, not
// device evidence.
//
// Checkout is shot with three pieces in the bag, added through the product
// pages' own Add to bag buttons, so the summary panel carries real lines.
//
// Usage: node internal/tooling/shoot-role-maps.mjs [base URL, default http://localhost:3311]
//   Serve a production build with ATELIER_LABS=1 first (apps/web: pnpm build && pnpm start).
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const origin = process.argv[2] ?? 'http://localhost:3311';
const out = join(repo, 'internal/docs/evidence/ui-pass/visual/w1-directions');
mkdirSync(out, { recursive: true });

const MAPS = ['ink', 'sage', 'walnut'];
const SCHEMES = ['light', 'dark'];
const WIDTHS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];
const BAG = [
  ['arc-sofa', 'Sage wool'],
  ['halo-floor-lamp', null],
  ['form-lounge-chair', 'Cognac leather'],
];

const browser = await chromium.launch();
for (const map of MAPS) {
  for (const scheme of SCHEMES) {
    for (const size of WIDTHS) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: scheme });
      const page = await context.newPage();
      const base = `${origin}/labs/directions/${map}`;
      const shot = async (screen) => {
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        // Scroll once so lazy photos load, then let next/image swap the placeholders.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 120));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForFunction(() => [...document.images].every((img) => img.complete || img.getClientRects().length === 0), null, { timeout: 15000 });
        await page.screenshot({ path: join(out, `${map}-${screen}-${size.name}-${scheme}.png`), fullPage: true });
      };

      await page.goto(base);
      await shot('home');

      // The accent's two jobs in one frame: a chosen cloth (selected ring) and
      // the keyboard focus ring on the next tile. The rail only.
      await page.getByRole('radio', { name: 'Sage wool' }).first().click();
      await page.keyboard.press('Tab');
      await page.waitForTimeout(300);
      await page.getByRole('radiogroup').first().screenshot({ path: join(out, `${map}-rail-${size.name}-${scheme}.png`) });

      for (const [slug, material] of BAG) {
        await page.goto(`${base}/products/${slug}`);
        if (material) await page.getByRole('radio', { name: new RegExp(`^${material}`) }).first().click();
        await page.getByRole('button', { name: 'Add to bag' }).click();
        await page.getByText('Added to your bag').waitFor();
        if (slug === 'arc-sofa') await shot('product');
      }

      await page.goto(`${base}/checkout`);
      await page.getByText('Lounge Chair', { exact: false }).first().waitFor();
      await shot('checkout');
      await context.close();
      console.log(`${map} ${scheme} ${size.name}: home, product, checkout`);
    }
  }
}
await browser.close();
