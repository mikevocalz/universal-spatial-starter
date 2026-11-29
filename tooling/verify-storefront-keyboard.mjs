// Keyboard check of the storefront's radio groups and header link, in
// Playwright Chromium (docs/design/ACCESSIBILITY.md, issues 1 and 2).
//
// For the home material rail and the product page's material rows:
//   - the group is one Tab stop (Tab enters on the checked option, or the
//     first when none is checked, and the next Tab leaves the group);
//   - ArrowRight/ArrowDown, ArrowLeft/ArrowUp, Home and End move the choice
//     and the focus together, wrapping at the ends;
//   - the choice is written to the URL as ?material=.
// And the header bag link's accessible name is "Your bag, N pieces".
//
// Usage: node tooling/verify-storefront-keyboard.mjs [base URL, default http://localhost:3311]
//   against a production build served with ATELIER_LABS=1. Exits 1 on any failure.
import { chromium } from 'playwright';

const origin = process.argv[2] ?? 'http://localhost:3311';
const base = `${origin}/labs/directions/index`;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const focused = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    return { role: el?.getAttribute('role') ?? el?.tagName.toLowerCase(), name: el?.getAttribute('aria-label') ?? el?.textContent?.trim(), checked: el?.getAttribute('aria-checked') };
  });
const material = () => new URL(page.url()).searchParams.get('material');
const tabStops = (group) => group.locator('[role="radio"][tabindex="0"]').count();

async function tabInto(group) {
  await page.locator('body').focus();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (await group.evaluate((g) => g.contains(document.activeElement))) return true;
  }
  return false;
}

// Header link name.
await page.goto(base);
await page.waitForLoadState('networkidle');
const bagName = await page.locator('header a[href$="/bag"]').getAttribute('aria-label');
check(bagName === 'Your bag, 0 pieces', `bag link accessible name is "Your bag, 0 pieces" (got "${bagName}")`);

// Home rail: ten materials, none checked.
{
  const rail = page.getByRole('radiogroup', { name: 'Start with the material' });
  check((await tabStops(rail)) === 1, 'home rail has exactly one Tab stop before a choice');
  check(await tabInto(rail), 'Tab reaches the home rail');
  let f = await focused();
  check(f.role === 'radio' && f.name === 'Ivory bouclé' && f.checked === 'false', `Tab lands on the first tile when none is checked (got ${f.name}, checked=${f.checked})`);
  await page.keyboard.press('ArrowRight');
  f = await focused();
  check(f.name === 'Oatmeal linen' && f.checked === 'true', `ArrowRight moves focus and choice to Oatmeal linen (got ${f.name}, checked=${f.checked})`);
  check(material() === 'oatmeal-linen', `URL carries ?material=oatmeal-linen (got ${material()})`);
  await page.keyboard.press('End');
  f = await focused();
  check(f.name === 'Travertine' && f.checked === 'true', `End moves to the last tile, Travertine (got ${f.name})`);
  await page.keyboard.press('ArrowRight');
  f = await focused();
  check(f.name === 'Ivory bouclé' && f.checked === 'true', `ArrowRight on the last tile wraps to the first (got ${f.name})`);
  await page.keyboard.press('ArrowLeft');
  f = await focused();
  check(f.name === 'Travertine', `ArrowLeft on the first tile wraps to the last (got ${f.name})`);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  f = await focused();
  check(f.name === 'Sage wool' && f.checked === 'true', `Home then ArrowDown twice lands on Sage wool (got ${f.name})`);
  check(material() === 'sage-wool', `URL carries ?material=sage-wool (got ${material()})`);
  check((await tabStops(rail)) === 1, 'home rail still has exactly one Tab stop after a choice');
  await page.keyboard.press('Tab');
  const left = await rail.evaluate((g) => !g.contains(document.activeElement));
  check(left, 'one Tab leaves the rail');
  f = await focused();
  check(f.name === 'Show every piece', `the next stop is "Show every piece" above the narrowed grid (got ${f.name?.slice(0, 40)})`);
  const href = await page.getByRole('link', { name: /^Arc Modular Sofa/ }).getAttribute('href');
  check(href?.endsWith('/products/arc-sofa?material=sage-wool'), `the card link carries the filter (got ${href})`);
  await page.keyboard.down('Shift');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Shift');
  f = await focused();
  check(f.name === 'Sage wool', `Shift+Tab returns to the checked tile (got ${f.name})`);
  await page.keyboard.press('Space');
  check(material() === null, `Space on the checked tile clears the filter (URL ${page.url()})`);
}

// Product page rows: five materials for the Arc sofa, the first checked.
{
  await page.goto(`${base}/products/arc-sofa?material=charcoal-felt`);
  await page.waitForLoadState('networkidle');
  const rows = page.getByRole('radiogroup', { name: 'Material' });
  await rows.getByRole('radio', { name: 'Charcoal felt', checked: true }).waitFor();
  check(true, '?material=charcoal-felt preselects Charcoal felt');
  check((await tabStops(rows)) === 1, 'product rows have exactly one Tab stop');
  check(await tabInto(rows), 'Tab reaches the product rows');
  let f = await focused();
  check(f.name?.startsWith('Charcoal felt') && f.checked === 'true', `Tab lands on the checked row (got ${f.name})`);
  await page.keyboard.press('ArrowDown');
  f = await focused();
  check(f.name?.startsWith('Terracotta velvet') && f.checked === 'true', `ArrowDown moves to Terracotta velvet (got ${f.name})`);
  check(material() === 'terracotta-velvet', `URL follows the row (got ${material()})`);
  await page.keyboard.press('ArrowDown');
  f = await focused();
  check(f.name?.startsWith('Ivory bouclé'), `ArrowDown on the last row wraps to the first (got ${f.name})`);
  await page.keyboard.press('ArrowUp');
  f = await focused();
  check(f.name?.startsWith('Terracotta velvet'), `ArrowUp on the first row wraps to the last (got ${f.name})`);
  await page.keyboard.press('Home');
  f = await focused();
  check(f.name?.startsWith('Ivory bouclé') && f.checked === 'true', `Home moves to the first row (got ${f.name})`);
  const caption = await page.getByText('Shown in ivory bouclé.').count();
  check(caption === 1, 'the caption follows the choice ("Shown in ivory bouclé.")');
  await page.keyboard.press('Tab');
  f = await focused();
  check(f.name === 'Add to bag', `one Tab leaves the rows for Add to bag (got ${f.name})`);
  await page.keyboard.press('Enter');
  await page.getByText('Arc Modular Sofa in ivory bouclé is in your bag.').filter({ visible: true }).waitFor();
  const name = await page.locator('header a[href$="/bag"]').getAttribute('aria-label');
  check(name === 'Your bag, 1 piece', `bag link name updates to "Your bag, 1 piece" (got "${name}")`);
}

await browser.close();
console.log(failures.length ? `${failures.length} failed` : 'all keyboard checks passed');
process.exit(failures.length ? 1 : 0);
