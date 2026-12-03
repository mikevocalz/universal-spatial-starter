// Screenshot sweep for the ATELIER UI pass: every route in a route list, at
// each width and colour scheme, signed out and signed in, in Playwright
// Chromium. W0 shoots BEFORE with it and W7 shoots AFTER with the same list.
//
//   node internal/tooling/ui-sweep.mjs --base http://localhost:3410 --out internal/docs/evidence/ui-pass/visual/before
//
// Options (all optional):
//   --routes <file>      route list, default internal/tooling/ui-sweep.routes.json
//   --base <url>         storefront origin (default http://localhost:3000)
//   --labs-base <url>    origin of a build with ATELIER_LABS=1; labs routes are skipped without it
//   --admin-base <url>   dashboard origin (apps/admin-vite); dashboard routes are skipped without it
//   --out <dir>          output folder, default internal/docs/evidence/ui-pass/visual/before
//   --widths 390,768,1440   --schemes light,dark   --states signed-out,signed-in,staff
//   --only <id,id>       route ids to shoot
//   --max-height <px>    clip full-page captures to this height (default 6000)
//   --manifest <name>    manifest file name (default manifest.json), so several
//                        runs split by --states or --schemes can share --out
//
// Signed-in shots sign in through Better Auth's email endpoint with
// UI_SWEEP_EMAIL and UI_SWEEP_PASSWORD, then run the list's `populate` steps
// (pressing real buttons on real pages) once; every later signed-in context
// starts from the saved cookies and storage. Staff shots
// use UI_SWEEP_ADMIN_EMAIL and UI_SWEEP_ADMIN_PASSWORD on the dashboard's own
// login form. Credentials come from the environment only and are never
// written to the output.
//
// Output: one PNG per capture, named <id>--<state>--<width>--<scheme>.png, and
// manifest.json with the HTTP status, <h1> text, landmark counts, horizontal
// overflow and console errors of every capture. No HTML is written.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith('--')) throw new Error(`Unexpected argument ${key}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`${key} needs a value`);
    args[key.slice(2)] = value;
    i += 1;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const list = (value, fallback) => (value ?? fallback).split(',').map((item) => item.trim()).filter(Boolean);
const routesFile = resolve(repo, args.routes ?? 'internal/tooling/ui-sweep.routes.json');
const outDir = resolve(repo, args.out ?? 'internal/docs/evidence/ui-pass/visual/before');
const base = args.base ?? 'http://localhost:3000';
const labsBase = args['labs-base'];
const adminBase = args['admin-base'];
const widths = list(args.widths, '390,768,1440').map(Number);
const schemes = list(args.schemes, 'light,dark');
const states = list(args.states, 'signed-out,signed-in,staff');
const only = args.only ? new Set(list(args.only, '')) : null;
const maxHeight = Number(args['max-height'] ?? 6000);
const manifestName = args.manifest ?? 'manifest.json';
const HEIGHT = { 390: 844, 768: 1024, 1440: 900 };

const { routes, populate = [] } = JSON.parse(readFileSync(routesFile, 'utf8'));
mkdirSync(outDir, { recursive: true });

function originFor(route) {
  if (route.dashboard) return adminBase;
  if (route.labs) return labsBase;
  return base;
}

function statesFor(route) {
  const allowed = route.states ?? (route.dashboard ? ['signed-out', 'staff'] : ['signed-out', 'signed-in']);
  return allowed.filter((state) => states.includes(state));
}

async function signInShopper(context, origin) {
  const email = process.env.UI_SWEEP_EMAIL;
  const password = process.env.UI_SWEEP_PASSWORD;
  if (!email || !password) throw new Error('signed-in shots need UI_SWEEP_EMAIL and UI_SWEEP_PASSWORD');
  const response = await context.request.post(`${origin}/payload-api/auth/sign-in/email`, {
    data: { email, password },
    headers: { origin },
  });
  if (!response.ok()) throw new Error(`shopper sign-in failed with HTTP ${response.status()}`);
}

async function signInStaff(page, origin) {
  const email = process.env.UI_SWEEP_ADMIN_EMAIL;
  const password = process.env.UI_SWEEP_ADMIN_PASSWORD;
  if (!email || !password) throw new Error('staff shots need UI_SWEEP_ADMIN_EMAIL and UI_SWEEP_ADMIN_PASSWORD');
  await page.goto(`${origin}/admin/login`, { waitUntil: 'networkidle' });
  await page.getByLabel(/email/i).first().fill(email);
  await page.getByLabel(/password/i).first().fill(password);
  await page.getByRole('button', { name: /^(log ?in|sign in)$/i }).first().click();
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 30000 });
}

async function runPopulate(page, origin) {
  const log = [];
  for (const step of populate) {
    await page.goto(`${origin}${step.path}`, { waitUntil: 'domcontentloaded' });
    for (const { role, name, on } of step.press) {
      const control = page.getByRole(role, { name }).first();
      // `on` names the same control once it is already on (a saved piece reads
      // "Remove from wishlist"), so a rerun never undoes an earlier save.
      const alreadyOn = on ? page.getByRole(role, { name: on }).first() : null;
      try {
        await (alreadyOn ? control.or(alreadyOn) : control).waitFor({ timeout: 30000 });
        if (alreadyOn && (await alreadyOn.count()) > 0) {
          log.push({ path: step.path, role, name, result: 'already on' });
          continue;
        }
        await control.click({ timeout: 15000 });
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        log.push({ path: step.path, role, name, result: 'pressed' });
      } catch (error) {
        log.push({ path: step.path, role, name, result: `not pressed: ${String(error).split('\n')[0].slice(0, 200)}` });
      }
    }
  }
  return log;
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  // Scroll once so lazy images load, then return to the top.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight / 2));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 60));
    }
    window.scrollTo(0, 0);
  });
  await page
    .waitForFunction(() => [...document.images].every((img) => img.complete || img.getClientRects().length === 0), null, { timeout: 8000 })
    .catch(() => {});
}

async function describe(page) {
  return page.evaluate(() => ({
    title: document.title,
    h1: [...document.querySelectorAll('h1')].map((node) => node.textContent?.trim() ?? ''),
    main: document.querySelectorAll('main, [role="main"]').length,
    nav: document.querySelectorAll('nav, [role="navigation"]').length,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    height: document.documentElement.scrollHeight,
  }));
}

const browser = await chromium.launch();
const manifest = { base, labsBase: labsBase ?? null, adminBase: adminBase ?? null, startedAt: new Date().toISOString(), captures: [], skipped: [], populate: [] };

const sessions = {};
const selected = routes.filter((route) => !only || only.has(route.id));
for (const route of selected) {
  if (!originFor(route)) manifest.skipped.push({ id: route.id, reason: route.dashboard ? 'no --admin-base' : 'no --labs-base' });
}

for (const state of states) {
  for (const width of widths) {
    for (const scheme of schemes) {
      const batch = selected.filter((route) => originFor(route) && statesFor(route).includes(state));
      if (batch.length === 0) continue;
      const context = await browser.newContext({
        viewport: { width, height: HEIGHT[width] ?? 900 },
        deviceScaleFactor: 1,
        colorScheme: scheme,
        reducedMotion: 'reduce',
        ...(sessions[state] ? { storageState: sessions[state] } : {}),
      });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 300)); });
      page.on('pageerror', (error) => errors.push(String(error).slice(0, 300)));

      // Sign in and populate once per state; later contexts reuse the saved
      // cookies and storage, so every width and scheme shows the same account.
      if (state === 'signed-in' && !sessions[state]) {
        for (const origin of new Set(batch.map(originFor))) {
          await signInShopper(context, origin);
          manifest.populate.push(...(await runPopulate(page, origin)));
        }
        sessions[state] = await context.storageState();
      }
      if (state === 'staff' && !sessions[state]) {
        await signInStaff(page, adminBase);
        sessions[state] = await context.storageState();
      }

      for (const route of batch) {
        const origin = originFor(route);
        const file = `${route.id}--${state}--${width}--${scheme}.png`;
        errors.length = 0;
        let status = null;
        try {
          const response = await page.goto(`${origin}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
          status = response?.status() ?? null;
          await settle(page);
          const facts = await describe(page);
          const clip = facts.height > maxHeight ? { x: 0, y: 0, width, height: maxHeight } : undefined;
          await page.screenshot({ path: join(outDir, file), fullPage: true, ...(clip ? { clip } : {}) });
          manifest.captures.push({
            id: route.id, pattern: route.pattern, path: route.path, state, width, scheme, status,
            file: relative(repo, join(outDir, file)), clipped: Boolean(clip), ...facts, consoleErrors: [...errors],
          });
          console.log(`${state} ${width} ${scheme} ${route.id} ${status}`);
        } catch (error) {
          manifest.captures.push({ id: route.id, pattern: route.pattern, path: route.path, state, width, scheme, status, file: null, error: String(error).slice(0, 500) });
          console.log(`${state} ${width} ${scheme} ${route.id} FAILED ${String(error).slice(0, 160)}`);
        }
      }
      await context.close();
    }
  }
}

await browser.close();
manifest.finishedAt = new Date().toISOString();
writeFileSync(join(outDir, manifestName), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${manifest.captures.length} captures, ${manifest.captures.filter((capture) => capture.error).length} failed, manifest at ${relative(repo, join(outDir, manifestName))}`);
