// Lighthouse on the W1 direction routes (storefront home and product page),
// mobile emulation with Lighthouse's default simulated throttling (Slow 4G,
// 4x CPU). Each page gets a navigation (LCP, CLS, TBT) and a timespan in
// which the script makes the page's real interactions, for INP.
//
// Lighthouse and puppeteer-core are tools here, not repo dependencies:
//   npm i lighthouse@13.6.0 puppeteer-core  (in a scratch folder)
//   NODE_PATH=<scratch>/node_modules CHROME_PATH=<chromium> \
//     node internal/tooling/lighthouse-directions.mjs [origin]
// Output: internal/docs/evidence/W1/lighthouse/<direction>-<screen>.json (summary), plus
// the full flow report as .html when LH_HTML=1 (about 1 MB each, not
// committed). RUNS=3 repeats each page and keeps the median
// run by LCP (a shared machine makes single runs noisy); DIRECTIONS=index
// limits the set.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const origin = process.argv[2] ?? 'http://localhost:3311';
const out = join(repo, 'internal/docs/evidence/W1/lighthouse');
mkdirSync(out, { recursive: true });

const scratch = createRequire(join(process.env.NODE_PATH, 'noop.js'));
const puppeteer = (await import(pathToFileURL(scratch.resolve('puppeteer-core')).href)).default;
const { startFlow } = await import(pathToFileURL(scratch.resolve('lighthouse')).href);

const PAGES = [
  // [screen, path, interactions as accessible names to click]
  ['home', '', ['Sage wool', 'Show every piece']],
  ['product', '/products/arc-sofa', ['Sage wool', 'Charcoal felt', 'Add to bag']],
];

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const rows = [];
const RUNS = Number(process.env.RUNS ?? 1);
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
for (const direction of (process.env.DIRECTIONS ?? 'plinth,evening,index').split(',')) {
  for (const [screen, path, clicks] of PAGES) {
    const runs = [];
    for (let run = 0; run < RUNS; run++) {
      const page = await browser.newPage();
      const url = `${origin}/labs/directions/${direction}${path}`;
      const flow = await startFlow(page, { name: `${direction} ${screen}` });
      await flow.navigate(url);
      await flow.startTimespan();
      for (const name of clicks) {
        const target = await page.$(`::-p-aria(${name})`);
        if (target) {
          await target.click();
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }
      await flow.endTimespan();
      const result = await flow.createFlowResult();
      const [nav, span] = result.steps.map((step) => step.lhr);
      const audit = (lhr, id) => lhr.audits[id]?.numericValue;
      const row = {
        direction,
        screen,
        url,
        performance: Math.round(nav.categories.performance.score * 100),
        accessibility: Math.round(nav.categories.accessibility.score * 100),
        lcpMs: Math.round(audit(nav, 'largest-contentful-paint')),
        cls: Number(audit(nav, 'cumulative-layout-shift').toFixed(3)),
        tbtMs: Math.round(audit(nav, 'total-blocking-time')),
        inpMs: audit(span, 'interaction-to-next-paint') === undefined ? null : Math.round(audit(span, 'interaction-to-next-paint')),
        interactions: clicks,
        lighthouse: nav.lighthouseVersion,
        formFactor: nav.configSettings.formFactor,
        throttling: nav.configSettings.throttlingMethod,
      };
      runs.push({ row, report: await flow.generateReport() });
      await page.close();
    }
    const lcp = median(runs.map((r) => r.row.lcpMs));
    const chosen = runs.find((r) => r.row.lcpMs === lcp);
    const inps = runs.map((r) => r.row.inpMs).filter((v) => v !== null);
    const row = { ...chosen.row, runs: RUNS, inpMs: inps.length ? median(inps) : null, allRuns: runs.map((r) => ({ lcpMs: r.row.lcpMs, cls: r.row.cls, tbtMs: r.row.tbtMs, inpMs: r.row.inpMs })) };
    rows.push(row);
    writeFileSync(join(out, `${direction}-${screen}.json`), JSON.stringify(row, null, 2));
    if (process.env.LH_HTML === '1') writeFileSync(join(out, `${direction}-${screen}.html`), chosen.report);
    console.log(JSON.stringify(row));
  }
}
await browser.close();
writeFileSync(join(out, `summary-${process.env.DIRECTIONS ?? 'all'}.json`), JSON.stringify(rows, null, 2));
