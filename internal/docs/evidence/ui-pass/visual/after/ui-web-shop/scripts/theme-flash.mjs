// Theme bootstrap proof: system scheme light, cookie app-theme=dark, every
// external script blocked so Next's runtime and React never run. Whatever
// paints is what the parser produced with the inline bootstrap alone.
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch();
const results = [];
for (const [name, cookie, block] of [['cookie-dark-js-blocked', 'dark', true], ['cookie-light-system-dark-js-blocked', 'light', true], ['no-cookie-js-blocked', null, true]]) {
  const scheme = name.includes('system-dark') ? 'dark' : 'light';
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width: 1440, height: 900 } });
  if (cookie) await context.addCookies([{ name: 'app-theme', value: cookie, url: base }]);
  const page = await context.newPage();
  let blocked = 0;
  if (block) await page.route('**/*.js', (route) => { blocked++; return route.abort(); });
  await page.goto(`${base}/home`, { waitUntil: 'load' });
  const state = await page.evaluate(() => ({
    dataTheme: document.documentElement.getAttribute('data-theme'),
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    bg: getComputedStyle(document.body).backgroundColor,
    hydrated: !!(window).next,
  }));
  await page.screenshot({ path: `${out}/${name}.png` });
  results.push({ name, systemScheme: scheme, cookie, blockedScripts: blocked, ...state });
  await context.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
