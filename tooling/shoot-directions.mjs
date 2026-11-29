// Captures the W1 storefront routes (home, product page, bag) in a real
// browser (Playwright Chromium), into docs/evidence/W1/directions/.
//
// For each scheme (light, dark) and width (desktop 1440 x 900, web 320 x 640):
//   index-<screen>-<width>[-dark].png             full page, the default state
//   index-<screen>-<state>-<width>[-dark].png     one per state the screen has
// Plus first-viewport captures (not full page) of home and the product page at
// 320 x 640 and 390 x 844, the device-matrix rows (foldable folded 360 x 800,
// foldable open 720 x 800, tablet 820 x 1180) for all three screens, and
// forced-colours captures of the material choice.
//
// Every state comes from a real code path, never a demo switch:
//   offline      context.setOffline(true) after load (navigator.onLine + events)
//   loading      the photos (product) or the pricing server action (bag) held back
//   error        the bag's pricing server action aborted, then a quantity change
//   empty        a fresh session with nothing added
//   not-found    an unknown product slug
//   material     home after choosing Sage wool (the grid narrows to two pieces, chips cross the cards)
//   from-home    the product page reached from the Sage wool filter (?material=)
// The bag is a real session state: three pieces added through the product
// pages' own Add to bag buttons.
//
// Usage: node tooling/shoot-directions.mjs [base URL, default http://localhost:3311]
//   Serve a production build with ATELIER_LABS=1 first (apps/web: node scripts/next.mjs build && ... start -p 3311).
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const origin = process.argv[2] ?? 'http://localhost:3311';
const out = join(repo, 'docs/evidence/W1/directions');
mkdirSync(out, { recursive: true });

const base = `${origin}/labs/directions/index`;
const SCHEMES = ['light', 'dark'];
const WIDTHS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'web-320', width: 320, height: 640 },
];
const FIRST_VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];
// Window-class stand-ins for the device rows (docs/design/DEVICE-MATRIX.md); browser captures, not device evidence.
const DEVICE_ROWS = [
  { name: 'foldable-folded-360', width: 360, height: 800 },
  { name: 'foldable-open-720', width: 720, height: 800 },
  { name: 'tablet-820', width: 820, height: 1180 },
];
const BAG = [
  ['arc-sofa', 'Sage wool'],
  ['halo-floor-lamp', null],
  ['form-lounge-chair', 'Cognac leather'],
];
const isQuote = (route) => route.request().method() === 'POST' && new URL(route.request().url()).pathname.endsWith('/bag');

const browser = await chromium.launch();
const written = [];

/** Lets lazy photos load, then waits for next/image to swap placeholders for decoded photos. */
async function settle(page, { scroll = true, images = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  if (scroll) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      window.scrollTo(0, 0);
    });
  }
  if (images) {
    // Lazy photos outside the viewport only load once scrolled to; without a scroll pass, wait for the ones in view.
    await page.waitForFunction(
      (all) =>
        [...document.images].every((img) => {
          if (img.complete || img.getClientRects().length === 0) return true;
          const r = img.getBoundingClientRect();
          return !all && (r.bottom < 0 || r.top > window.innerHeight);
        }),
      scroll,
      { timeout: 60000 },
    );
  }
  await page.waitForTimeout(150);
}

async function capture(page, file, { fullPage = true, ...opts } = {}) {
  await settle(page, opts);
  if (fullPage && page.viewportSize().width < 1024) {
    // Compact only: grow the viewport to the page instead of Playwright's stitched full-page
    // mode, so the compact sticky bars come to rest at the end of the page as
    // they do when a shopper scrolls there, rather than floating mid-capture.
    const viewport = page.viewportSize();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: viewport.width, height });
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(out, file) });
    await page.setViewportSize(viewport);
  } else {
    // From lg there are no sticky bars, and the product packshot is capped to the viewport height (svh), which a grown viewport would undo.
    await page.screenshot({ path: join(out, file), fullPage });
  }
  written.push(file);
}

async function context(scheme, size, extra = {}) {
  return browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: scheme, ...extra });
}

for (const scheme of SCHEMES) {
  const dark = scheme === 'dark' ? '-dark' : '';
  for (const size of WIDTHS) {
    const name = (screen, state) => `index-${screen}${state ? `-${state}` : ''}-${size.name}${dark}.png`;

    // A fresh session: the empty bag, then home, its material choice, and the product page reached from it.
    {
      const ctx = await context(scheme, size);
      const page = await ctx.newPage();
      await page.goto(`${base}/bag`);
      await page.getByText('Your bag is empty').waitFor();
      await capture(page, name('bag', 'empty'));

      await page.goto(base);
      await page.waitForLoadState('networkidle');
      await capture(page, name('home'));

      await ctx.setOffline(true);
      await page.getByText('You’re offline.').waitFor();
      await capture(page, name('home', 'offline'));
      await ctx.setOffline(false);
      await page.getByText('You’re offline.').waitFor({ state: 'detached' });

      await page.getByRole('radio', { name: 'Sage wool' }).click();
      await page.getByRole('heading', { name: '2 pieces in sage wool' }).waitFor();
      await capture(page, name('home', 'material'));

      await page.getByRole('link', { name: /^Arc Modular Sofa/ }).click();
      await page.waitForURL(/products\/arc-sofa\?material=sage-wool/);
      await page.getByRole('radio', { name: 'Sage wool', checked: true }).waitFor();
      await capture(page, name('product', 'from-home'), { fullPage: false });

      await page.goto(`${base}/products/not-a-piece`);
      await page.getByRole('heading', { name: 'This piece isn’t in the catalogue' }).waitFor();
      await capture(page, name('product', 'not-found'));
      await ctx.close();
    }

    // The product page's loading state: photos held back, so their blurred placeholders show.
    {
      const ctx = await context(scheme, size);
      const page = await ctx.newPage();
      const held = [];
      await page.route('**/_next/image**', (route) => held.push(route));
      await page.goto(`${base}/products/arc-sofa`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Arc Modular Sofa' }).waitFor();
      await capture(page, name('product', 'loading'), { scroll: false, images: false });
      await page.unroute('**/_next/image**');
      await Promise.all(held.map((route) => route.continue().catch(() => undefined)));
      await ctx.close();
    }

    // A session with three pieces: the product page, the bag, and the bag's states.
    {
      const ctx = await context(scheme, size);
      const page = await ctx.newPage();
      for (const [slug, material] of BAG) {
        await page.goto(`${base}/products/${slug}`);
        await page.waitForLoadState('networkidle');
        if (material) await page.getByRole('radio', { name: new RegExp(`^${material}`) }).click();
        await page.getByRole('button', { name: 'Add to bag' }).click();
        await page.getByText('is in your bag.').filter({ visible: true }).waitFor();
        if (slug === 'arc-sofa') {
          await capture(page, name('product'));
          await ctx.setOffline(true);
          await page.getByText('You’re offline.').waitFor();
          await capture(page, name('product', 'offline'));
          await ctx.setOffline(false);
          await page.getByText('You’re offline.').waitFor({ state: 'detached' });
        }
      }

      // Loading: the first pricing request is held, so the skeleton shows.
      const held = [];
      await page.route('**/bag', (route) => (isQuote(route) ? held.push(route) : route.continue()));
      await page.goto(`${base}/bag`);
      await page.getByText('Pricing your bag').waitFor({ state: 'attached' });
      await capture(page, name('bag', 'loading'), { scroll: false });
      await page.unroute('**/bag');
      await Promise.all(held.map((route) => route.continue().catch(() => undefined)));

      await page.goto(`${base}/bag`);
      await page.getByText('3 pieces', { exact: true }).waitFor();
      await page.getByText('Pricing your bag').waitFor({ state: 'detached' });
      await capture(page, name('bag'));

      // Error: pricing fails after a change; the lines stay and the last good subtotal shows.
      await page.route('**/bag', (route) => (isQuote(route) ? route.abort() : route.continue()));
      await page.getByRole('button', { name: 'One more: Arc Modular Sofa' }).click();
      await page.getByText('The bag couldn’t be priced just now.').waitFor();
      await capture(page, name('bag', 'error'));
      await page.unroute('**/bag');
      await page.getByRole('button', { name: 'Price the bag again' }).click();
      await page.getByText('The bag couldn’t be priced just now.').waitFor({ state: 'detached' });
      await page.getByRole('button', { name: 'One fewer: Arc Modular Sofa' }).click();
      await page.getByText('3 pieces', { exact: true }).waitFor();
      await page.getByText('Updating prices').waitFor({ state: 'detached' });

      await ctx.setOffline(true);
      await page.getByText('You’re offline.').waitFor();
      await capture(page, name('bag', 'offline'));
      await ctx.close();
    }
    console.log(`${scheme} ${size.name}: home, product, bag and their states`);
  }

  // First viewport only, as a shopper first sees it.
  for (const vp of FIRST_VIEWPORTS) {
    const ctx = await context(scheme, vp);
    const page = await ctx.newPage();
    for (const [screen, path] of [['home', ''], ['product', '/products/arc-sofa']]) {
      await page.goto(`${base}${path}`);
      await page.waitForLoadState('networkidle');
      await capture(page, `index-${screen}-first-${vp.width}x${vp.height}${dark}.png`, { fullPage: false, scroll: false });
    }
    await ctx.close();
  }
  console.log(`${scheme}: first viewports`);
}

// Device-matrix rows: home, the product page with Sage wool chosen, and the bag with the three pieces.
for (const scheme of SCHEMES) {
  const dark = scheme === 'dark' ? '-dark' : '';
  for (const row of DEVICE_ROWS) {
    const ctx = await context(scheme, row);
    const page = await ctx.newPage();
    await page.goto(base);
    await page.waitForLoadState('networkidle');
    await capture(page, `index-home-${row.name}${dark}.png`);
    for (const [slug, material] of BAG) {
      await page.goto(`${base}/products/${slug}`);
      await page.waitForLoadState('networkidle');
      if (material) await page.getByRole('radio', { name: new RegExp(`^${material}`) }).click();
      await page.getByRole('button', { name: 'Add to bag' }).click();
      await page.getByText('is in your bag.').filter({ visible: true }).waitFor();
      if (slug === 'arc-sofa') await capture(page, `index-product-${row.name}${dark}.png`);
    }
    await page.goto(`${base}/bag`);
    await page.getByText('3 pieces', { exact: true }).waitFor();
    await page.getByText('Pricing your bag').waitFor({ state: 'detached' });
    await capture(page, `index-bag-${row.name}${dark}.png`);
    await ctx.close();
  }
  console.log(`${scheme}: device rows`);
}

// Forced colours (Windows High Contrast): the chosen material must stay visible without colour.
for (const size of WIDTHS) {
  const ctx = await context('light', size, { forcedColors: 'active' });
  const page = await ctx.newPage();
  await page.goto(`${base}?material=sage-wool`);
  await page.getByRole('radio', { name: 'Sage wool', checked: true }).waitFor();
  await capture(page, `index-home-forced-colors-${size.name}.png`, { fullPage: false, scroll: false });
  await page.goto(`${base}/products/arc-sofa?material=sage-wool`);
  await page.getByRole('radio', { name: 'Sage wool', checked: true }).waitFor();
  await page.getByRole('radiogroup').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(out, `index-product-forced-colors-${size.name}.png`) });
  written.push(`index-product-forced-colors-${size.name}.png`);
  await ctx.close();
}
console.log('forced colours');

await browser.close();
console.log(`${written.length} captures in ${out}`);
