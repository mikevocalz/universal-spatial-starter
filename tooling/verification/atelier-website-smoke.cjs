const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'no-preference' });
    page.on('pageerror', (error) => errors.push(error.message));
    assert.equal((await page.goto(base + '/')).status(), 200);
    await page.waitForURL('**/home');
    const header = page.getByRole('banner'), footer = page.getByRole('contentinfo'), main = page.locator('#main');
    const consent = page.getByRole('button', { name: "Don't share" });
    await main.getByRole('heading', { level: 1 }).waitFor();
    await consent.click({ timeout: 5000 }).catch(() => {});
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    for (const [w, h] of [[1440, 960], [1024, 900], [768, 900], [390, 844], [320, 760]]) {
      await page.setViewportSize({ width: w, height: h });
      assert.equal(await header.count(), 1);
      assert.equal(await footer.count(), 1);
      assert.equal(await page.locator('[data-shell="tabs"],[data-shell="rail"]').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), w + ': no page overflow');
      if (w >= 768) {
        assert.deepEqual(await header.getByRole('navigation', { name: 'Main navigation' }).getByRole('link').allTextContents(), ['Shop', 'Showroom', 'Studio']);
        assert.ok(await header.getByRole('link', { name: 'Account', exact: true }).isVisible());
      } else {
        assert.ok(await header.getByRole('button', { name: 'Open menu' }).isVisible());
        assert.ok(await header.getByRole('link', { name: 'Shopping bag, empty' }).isVisible());
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const opener = header.getByRole('button', { name: 'Open menu' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'ATELIER navigation' });
    await dialog.waitFor({ timeout: 10000 });
    assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await opener.evaluate((el) => el === document.activeElement));

    await page.setViewportSize({ width: 1440, height: 960 });
    await page.evaluate(() => window.scrollTo(0, 0));

    // BentoGrid draws a compact and a desktop tree, each its own BentoReveal; one is displayed.
    const bento = page.locator('[data-motion="bento-reveal"]:visible');
    await bento.waitFor();
    await bento.scrollIntoViewIfNeeded();
    const targets = bento.locator('article:visible, [role="article"]:visible');
    assert.equal(await targets.count(), 5);
    // BentoRevealItem wraps each tile; Kinetrell writes the item's inline transform.
    const animated = await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-motion="bento-reveal"] article, [data-motion="bento-reveal"] [role="article"]')).some(el => el.getClientRects().length > 0 && el.parentElement.style.transform && el.parentElement.style.transform !== 'none'), null, { timeout: 3000 }).then(() => true, () => false);
    assert.equal(animated, true, 'Kinetrell applied inline transforms to visible bento tiles');
    await page.keyboard.press('End');
    await footer.getByRole('link', { name: 'Analytics and privacy' }).scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => scrollY > 1000), 'site uses normal page scroll');

    const reduced = await browser.newPage({ viewport: {width: 390, height: 844}, reducedMotion: 'reduce' });
    await reduced.goto(base + '/home');
    const reducedBento = reduced.locator('[data-motion="bento-reveal"]:visible');
    await reducedBento.waitFor();
    await reducedBento.scrollIntoViewIfNeeded();
    assert.equal(await reducedBento.locator('article:visible, [role="article"]:visible').count(), 5);
    assert.equal(await reducedBento.locator('article:visible, [role="article"]:visible').evaluateAll(els => els.every(el => getComputedStyle(el.parentElement).opacity === '1' && /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(getComputedStyle(el.parentElement).transform))), true);
    await footer.getByRole('link', { name: 'Showroom', exact: true }).click();
    await page.waitForURL('**/showroom', {waitUntil:'domcontentloaded'});
    await main.getByText('Open room tour', { exact: true }).first().click();
    await page.waitForURL('**/showroom/soft-forms-living-room', {waitUntil:'domcontentloaded'});
    await main.getByRole('heading', { name: 'Soft Forms Living Room', level: 1 }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: 5 desktop/mobile widths; real header/footer, zero rails/tabs, keyboard menu and normal document scroll; 5 bento tiles, Kinetrell motion and reduced-motion bypass; footer → showroom → room details.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
