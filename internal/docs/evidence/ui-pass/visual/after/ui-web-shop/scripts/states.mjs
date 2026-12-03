// States the route sweep does not reach: the product Lightbox open on a sized
// photo, and Search with no match. 390 and 1440, light and dark.
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch();
const report = [];
for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) {
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/products/arc-sofa`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /full screen/ }).first().click();
  const stage = page.locator('img[alt]').filter({ hasNot: page.locator('xx') });
  await page.waitForTimeout(1200);
  const frame = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.closest('[aria-modal="true"], [role="dialog"]') || getComputedStyle(i).position === 'absolute');
    const img = imgs.at(-1);
    if (!img) return null;
    const box = img.parentElement.getBoundingClientRect();
    const radius = getComputedStyle(img.closest('.overflow-hidden') ?? img.parentElement).borderTopLeftRadius;
    return { w: Math.round(box.width), h: Math.round(box.height), ratio: +(box.width / box.height).toFixed(3), natural: [img.naturalWidth, img.naturalHeight], radius, fit: getComputedStyle(img).objectFit };
  });
  await page.screenshot({ path: `${out}/lightbox--${width}--${scheme}.png` });
  report.push({ shot: `lightbox--${width}--${scheme}`, frame });
  await page.keyboard.press('Escape');
  await page.goto(`${base}/search`, { waitUntil: 'networkidle' });
  await page.getByRole('searchbox').fill('zzqx');
  await page.getByRole('searchbox').press('Enter');
  await page.getByText('Nothing matches that search').waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/search-empty--${width}--${scheme}.png`, fullPage: true });
  report.push({ shot: `search-empty--${width}--${scheme}` });
  await context.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
