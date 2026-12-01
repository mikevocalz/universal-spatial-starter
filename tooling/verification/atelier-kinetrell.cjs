const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';
const bench = { width: 1440, height: 900 };
const media = (page, mode) => page.locator(`[data-atelier-media="${mode}"]`).first();
const active = (page, mode) => page.waitForFunction((kind) => {
  const lens = document.querySelector(`[data-atelier-media="${kind}"] > div`);
  return lens?.style.transform && lens.style.transform !== 'none';
}, mode, { timeout: 8000 });

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: bench, reducedMotion: 'no-preference' });
    await page.goto(origin + '/shop');
    await page.getByRole('button', { name: "Don't share" }).click();
    await page.locator('html.lenis').waitFor({ state: 'attached' });
    await page.mouse.move(1200, 300);
    await page.mouse.wheel(0, 360);
    await page.waitForFunction(() => scrollY > 30);
    await media(page, 'card').hover();
    await active(page, 'card');

    await page.goto(origin + '/products/arc-sofa');
    await media(page, 'gallery').waitFor();
    await page.getByRole('button', { name: 'Show product photo 2' }).click();
    await active(page, 'gallery');
    await page.getByRole('img', { name: /Arc Modular Sofa in a room/i }).waitFor();

    await page.goto(origin + '/showroom/soft-forms-living-room');
    await active(page, 'editorial');
    assert.ok(await media(page, 'editorial').locator('img').first().isVisible());

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await phone.goto(origin + '/products/arc-sofa');
    await phone.getByRole('button', { name: "Don't share" }).click();
    await phone.getByRole('button', { name: 'Show product photo 2' }).tap();
    await phone.getByRole('img', { name: /Arc Modular Sofa in a room/i }).waitFor();
    assert.equal(await phone.locator('html.lenis').count(), 0);
    assert.equal(await media(phone, 'gallery').locator(':scope > div').evaluate((lens) => lens.style.transform), '');
    console.log('PASS: Lenis document wheel, GSAP catalog hover, gallery switch and Showroom reveal; mobile reduced-motion bypass.');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
