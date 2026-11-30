const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';
const pages = ['/home', '/shop', '/products/arc-sofa', '/showroom', '/showroom/soft-forms-living-room', '/search', '/bag', '/checkout', '/spaces', '/wishlist', '/account', '/inbox', '/account/privacy'];

async function main() {
  const browser = await chromium.launch();
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      for (const pathname of pages) {
        await page.goto(origin + pathname, { waitUntil: 'domcontentloaded' });
        await page.locator('#main').waitFor();
        await page.getByRole('contentinfo').waitFor();
        const flow = await page.evaluate(() => ({
          overflow: getComputedStyle(document.body).overflowY,
          mainWidth: document.querySelector('#main').clientWidth,
          mainHeight: document.querySelector('#main').clientHeight,
          windowWidth: document.scrollingElement.clientWidth,
          viewportHeight: innerHeight,
          pageHeight: document.scrollingElement.scrollHeight,
        }));
        const name = `${viewport.width}px ${pathname}`;
        assert.notEqual(flow.overflow, 'hidden', name);
        assert.equal(flow.mainWidth, flow.windowWidth, name);
        assert.ok(flow.mainHeight >= flow.viewportHeight - (viewport.width >= 768 ? 96 : 80) - 1, name);
        assert.ok(flow.pageHeight > flow.viewportHeight, name);

        // A wheel is a user input. scrollIntoView can pass even when
        // overflow:hidden prevents the user from scrolling the document.
        await page.mouse.move(viewport.width / 2, 300);
        await page.mouse.wheel(0, 430);
        await page.waitForFunction(() => window.scrollY > 0, undefined, { timeout: 3000 });
      }
      await page.close();
    }

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(origin + '/home');
    await phone.locator('#main').getByRole('heading', { level: 1 }).waitFor();
    const touch = await phone.context().newCDPSession(phone);
    const send = (type, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 180, y }] });
    await send('touchStart', 700);
    for (const y of [670, 600, 540, 480, 400, 330]) await send('touchMove', y);
    await send('touchEnd');
    await phone.waitForFunction(() => window.scrollY > 0, undefined, { timeout: 3000 });
    console.log(`PASS: ${pages.length} routes at 390px and 1440px with real wheel input, plus an emulated phone swipe.`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
