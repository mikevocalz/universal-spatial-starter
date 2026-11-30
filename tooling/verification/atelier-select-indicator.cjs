const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';

async function expectIndicator(control, label) {
  const position = await control.evaluate((element) => {
    const [indicator, ...duplicates] = element.parentElement.querySelectorAll('[data-select-indicator]');
    if (!indicator) return null;
    const frame = element.getBoundingClientRect();
    const glyph = indicator.querySelector('svg').getBoundingClientRect();
    const css = getComputedStyle(element);
    return {
      right: frame.right - glyph.right,
      center: (glyph.top + glyph.bottom - frame.top - frame.bottom) / 2,
      duplicates: duplicates.length,
      pointerEvents: getComputedStyle(indicator).pointerEvents,
      padding: parseFloat(css.paddingRight),
      appearance: css.appearance,
    };
  });
  assert.ok(position, label + ': shared arrow is present');
  assert.equal(position.duplicates, 0, label + ': one arrow');
  assert.ok(position.right >= 19 && position.right <= 21, label + ': 20px right inset (received ' + position.right + ')');
  assert.ok(Math.abs(position.center) < 1, label + ': vertically centered (received ' + position.center + ')');
  assert.equal(position.pointerEvents, 'none', label + ': arrow does not intercept pointer input');
  assert.ok(position.padding >= 56, label + ': text has room before arrow');
  return position;
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: {width, height: 880}, reducedMotion: 'reduce' });
      await page.goto(origin + '/shop');
      await page.getByRole('button', { name: "Don't share" }).click({timeout: 4200}).catch(() => {});
      const sort = page.getByRole('combobox', { name: 'Sort by' });
      await sort.waitFor();
      await page.getByRole('link', { name: 'Basalt Fire Table', exact: true }).waitFor();
      const plain = await expectIndicator(sort, width + ' sort');
      assert.equal(plain.appearance, 'none');
      await sort.selectOption('name-asc');
      assert.equal(await sort.inputValue(), 'name-asc');
      if (process.env.ATELIER_SELECT_SCREENSHOTS && width === 390) {
        await page.addStyleTag({content:'nextjs-portal{display:none!important}'});
        await sort.screenshot({path: '/tmp/Atelier-Shop-Shared-Arrow.png'});
      }
      await page.goto(origin + '/products/arc-sofa');
      const material = page.getByRole('combobox', { name: /^Material,/ });
      await material.waitFor();
      await expectIndicator(material, width + ' material');
      await material.press('Enter');
      const list = page.getByRole('listbox', { name: 'Material' });
      await list.waitFor();
      assert.equal(await list.getByRole('option').count(), 5);
      await page.waitForFunction(() => [...document.querySelectorAll('[role="listbox"] img')].every((img) => img.naturalWidth > 0));
      if (process.env.ATELIER_SELECT_SCREENSHOTS && width === 390) {
        await page.addStyleTag({content:'nextjs-portal{display:none!important}'});
        await material.scrollIntoViewIfNeeded();
        await page.screenshot({path:'/tmp/Atelier-Arc-Shared-Arrow.png'});
      }
      await page.keyboard.press('Escape');
      await list.waitFor({ state: 'hidden' });
      assert.ok(await material.evaluate((el) => el === document.activeElement));
      await page.close();
    }
    console.log('PASS: shared inset and center for Sort and Material at 390px and 1440px; native HTML sort selection and keyboard swatch picker still work.');
  } finally { await browser.close(); }
})().catch((error) => {console.error(error);process.exitCode=1;});
