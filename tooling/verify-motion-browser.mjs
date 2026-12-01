#!/usr/bin/env node
// Real-browser checks for the web motion layer (docs/motion/GRAMMAR.md):
// one requestAnimationFrame loop drives GSAP and Lenis, and Lenis leaves
// keyboard, assistive-technology, anchor and nested scrolling intact.
//
//   node tooling/verify-motion-browser.mjs --storybook http://127.0.0.1:6106 [--web http://127.0.0.1:3106] [--product arc-sofa] [--room soft-forms-living-room]
//
// --storybook is a served storybook-static (the Motion/Recipes stories);
// --web is a running `next start` of apps/web with the seeded store behind it
// (Payload content and Medusa); --product and --room pick the product handle
// and showroom room it opens (default arc-sofa, soft-forms-living-room).
// Prints one line per check and a JSON summary; exits 1 on any failure.
import { chromium } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith('--') ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), []),
);
if (!args.storybook) {
  console.error('usage: verify-motion-browser.mjs --storybook <url> [--web <url>]');
  process.exit(2);
}

// Installed before any page script. Every rAF callback belongs to a chain: a
// callback scheduled from inside a rAF callback joins its parent's chain, one
// scheduled from anywhere else starts a new chain. A loop (GSAP's ticker,
// Lenis's own raf if it ran one) is a chain that shows up frame after frame.
// Lenis moves its wrapper with scrollTo; GSAP writes style.transform. Both are
// tagged with the chain that was running when they happened.
const PROBE = () => {
  const raf = window.requestAnimationFrame.bind(window);
  let nextChain = 1;
  let running = null;
  const probe = { frames: [], writes: [], recording: false, origins: {} };
  window.__motionProbe = probe;
  window.requestAnimationFrame = (cb) => {
    let chain = running;
    if (chain === null) {
      chain = nextChain++;
      // Where the loop was started: the first frames of the scheduling stack.
      probe.origins[chain] = (new Error().stack ?? '').split('\n').slice(2, 6).map((l) => l.trim()).join(' | ');
    }
    return raf((t) => {
      const outer = running;
      running = chain;
      if (probe.recording) {
        const last = probe.frames[probe.frames.length - 1];
        if (last && last.t === t) last.chains.add(chain);
        else probe.frames.push({ t, chains: new Set([chain]) });
      }
      probe.lastChain = chain;
      try {
        cb(t);
      } finally {
        running = outer;
        queueMicrotask(() => {
          probe.lastChain = null;
        });
      }
    });
  };
  const scrollTo = Element.prototype.scrollTo;
  Element.prototype.scrollTo = function (...a) {
    if (probe.recording) probe.writes.push({ kind: 'lenis-scrollTo', chain: running });
    return scrollTo.apply(this, a);
  };
  // Lenis on the document scrolls the window (its wrapper) the same way.
  const windowScrollTo = window.scrollTo.bind(window);
  window.scrollTo = (...a) => {
    if (probe.recording) probe.writes.push({ kind: 'lenis-scrollTo', chain: running });
    return windowScrollTo(...a);
  };
  // GSAP assigns element.style.transform, an own data property in Chromium,
  // so it cannot be wrapped. A MutationObserver sees the style change instead:
  // its records are delivered at the microtask checkpoint that follows each
  // rAF callback, before the next callback runs, so the last chain to run is
  // the one that wrote. The clear is queued after the records, so a write
  // made outside rAF (an event handler) is attributed to no chain.
  new MutationObserver((records) => {
    if (!probe.recording) return;
    for (const r of records) {
      if (r.target instanceof HTMLElement && r.target.style.transform) probe.writes.push({ kind: 'gsap-transform', chain: probe.lastChain });
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
};

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${typeof detail === 'string' ? detail : JSON.stringify(detail)})` : ''}`);
};

const story = (id) => `${args.storybook.replace(/\/$/, '')}/iframe.html?id=${id}&viewMode=story`;
const settle = (page, ms) => page.waitForTimeout(ms);
// A story with a play function drives itself after it renders (the drawer
// story opens, tabs and closes the drawer). Wait for that to finish so the
// checks below do not race it.
const firstFrame = (page) =>
  page
    .waitForFunction(() => {
      const el = document.querySelector('[data-motion="shared-element"] .origin-top-left') ?? document.querySelector('.origin-top-left');
      const t = el && getComputedStyle(el).transform;
      return t && !/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(t) ? t : null;
    }, null, { polling: 'raf', timeout: 3000 })
    .then((h) => h.jsonValue(), () => 'none');
async function openStory(page, id) {
  await page.goto(story(id));
  await page
    .waitForFunction(() => ['finished', 'completed', 'errored', 'aborted'].includes(window.__STORYBOOK_PREVIEW__?.currentRender?.phase), null, { timeout: 15000 })
    .catch(() => {});
}

async function tickerReport(page, wrapperSelector, wheels = 4) {
  await page.evaluate(() => {
    const p = window.__motionProbe;
    p.frames = [];
    p.writes = [];
    p.recording = true;
  });
  const box = await page.locator(wrapperSelector).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(200, box.height / 2));
  for (let i = 0; i < wheels; i += 1) {
    await page.mouse.wheel(0, 240);
    await settle(page, 60);
  }
  await settle(page, 900);
  return page.evaluate(() => {
    const p = window.__motionProbe;
    p.recording = false;
    const counts = new Map();
    for (const f of p.frames) for (const c of f.chains) counts.set(c, (counts.get(c) ?? 0) + 1);
    const frames = p.frames.length;
    const loops = [...counts].filter(([, n]) => n >= frames * 0.6).map(([c]) => c);
    const working = new Set(p.writes.map((w) => w.chain).filter((c) => c !== null));
    const writeChains = (kind) => [...new Set(p.writes.filter((w) => w.kind === kind).map((w) => w.chain))];
    return {
      frames,
      loops,
      loopOrigins: Object.fromEntries(loops.map((c) => [c, p.origins[c] ?? 'unknown'])),
      workingLoops: loops.filter((c) => working.has(c)),
      idleLoops: loops.filter((c) => !working.has(c)),
      maxChainsInOneFrame: Math.max(0, ...p.frames.map((f) => f.chains.size)),
      lenisWrites: p.writes.filter((w) => w.kind === 'lenis-scrollTo').length,
      lenisChains: writeChains('lenis-scrollTo'),
      gsapWrites: p.writes.filter((w) => w.kind === 'gsap-transform').length,
      gsapChains: writeChains('gsap-transform'),
    };
  });
}

// ScrollTrigger keeps an empty rAF loop alive while it is enabled
// (gsap/ScrollTrigger.js:61-62, `_rafBugFix`, "a super simple loop to keep it
// alive and smooth out repaints"). It runs no callbacks and writes nothing, so
// the check is on the loop that does the work: exactly one, and both Lenis's
// scroll writes and GSAP's style writes happen on it.
function assertSingleTicker(label, r) {
  const ticker = r.workingLoops[0];
  check(`${label}: exactly one rAF loop does motion work`, r.workingLoops.length === 1 && r.frames > 20, {
    frames: r.frames,
    loops: r.loops,
    workingLoops: r.workingLoops,
    idleLoops: r.idleLoops,
    loopOrigins: r.loopOrigins,
  });
  check(`${label}: every other recurring loop is idle (at most ScrollTrigger's keep-alive)`, r.idleLoops.length <= 1, { idleLoops: r.idleLoops });
  check(`${label}: Lenis scroll writes all happen on that loop (no Lenis loop of its own)`, r.lenisWrites > 0 && r.lenisChains.length === 1 && r.lenisChains[0] === ticker, {
    lenisWrites: r.lenisWrites,
    lenisChains: r.lenisChains,
  });
  check(`${label}: GSAP style writes during rAF all happen on that same loop`, r.gsapWrites > 0 && r.gsapChains.filter((c) => c !== null).every((c) => c === ticker), {
    gsapWrites: r.gsapWrites,
    gsapChains: r.gsapChains,
  });
}

const browser = await chromium.launch();
try {
  // ---- Storybook: the scroll-driven hero inside SmoothScrollArea --------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(PROBE);
    const page = await context.newPage();
    await openStory(page, 'motion-recipes--scroll-driven-hero');
    const wrapper = page.getByRole('region', { name: 'Home' });
    await wrapper.waitFor();
    await settle(page, 600);
    check('storybook: Lenis is mounted on the scroll area', await wrapper.evaluate((el) => el.classList.contains('lenis')));
    assertSingleTicker('storybook', await tickerReport(page, '[aria-label="Home"]'));
    const copyOpacity = await page.evaluate(() => {
      const heading = [...document.querySelectorAll('[role="heading"]')].find((h) => h.textContent?.startsWith('Rooms that'));
      return heading ? Number(getComputedStyle(heading.parentElement).opacity) : null;
    });
    check('storybook: hero copy fades as the page scrolls (scrub is live)', copyOpacity !== null && copyOpacity < 1, { copyOpacity });

    // Keyboard. The region is focusable; Home, ArrowDown, PageDown, Space and End scroll it.
    const top = () => wrapper.evaluate((el) => Math.round(el.scrollTop));
    const idle = () => page.waitForFunction(() => !document.querySelector('[aria-label="Home"]')?.classList.contains('lenis-scrolling'));
    await idle();
    await wrapper.focus();
    await page.keyboard.press('Home');
    await settle(page, 700);
    const steps = { Home: [null, await top()] };
    for (const key of ['ArrowDown', 'PageDown', 'Space', 'End']) {
      const before = await top();
      await page.keyboard.press(key);
      await settle(page, 700);
      steps[key] = [before, await top()];
    }
    const max = await wrapper.evaluate((el) => el.scrollHeight - el.clientHeight);
    check(
      'keyboard: Home goes to the top; ArrowDown, PageDown and Space scroll down; End reaches the bottom',
      steps.Home[1] === 0 && steps.ArrowDown[1] > steps.ArrowDown[0] && steps.PageDown[1] > steps.PageDown[0] && steps.Space[1] > steps.Space[0] && Math.abs(steps.End[1] - max) <= 1,
      { ...steps, max },
    );

    // Assistive technology moves focus or calls scrollIntoView; neither goes
    // through wheel events. Read twice: Lenis must not pull the page back.
    await page.keyboard.press('Home');
    await settle(page, 700);
    await idle();
    await page.getByRole('region', { name: 'Collection list' }).evaluate((el) => el.focus());
    await settle(page, 100);
    const focusSoon = await top();
    await settle(page, 1000);
    const focusLater = await top();
    check('screen reader: focus moving below the fold scrolls there and stays', focusSoon > 0 && focusLater === focusSoon, { focusSoon, focusLater });
    await page.keyboard.press('Home');
    await settle(page, 700);
    await page.evaluate(() => document.querySelectorAll('[role="heading"]')[1]?.scrollIntoView());
    await settle(page, 100);
    const intoSoon = await top();
    await settle(page, 1000);
    const intoLater = await top();
    check('screen reader: scrollIntoView lands and stays', intoSoon > 0 && intoLater === intoSoon, { intoSoon, intoLater });

    // Anchor: the browser's own jump and focus move.
    await wrapper.focus();
    await page.keyboard.press('Home');
    await settle(page, 700);
    await page.getByRole('link', { name: 'See the collections' }).focus();
    await page.keyboard.press('Enter');
    await settle(page, 900);
    const anchor = await page.evaluate(() => {
      const target = document.getElementById('collections');
      const wrap = document.querySelector('[aria-label="Home"]');
      const t = target.getBoundingClientRect();
      const w = wrap.getBoundingClientRect();
      return { hash: location.hash, targetTop: Math.round(t.top - w.top), scrollTop: Math.round(wrap.scrollTop) };
    });
    await page.keyboard.press('Tab');
    const focusedAfterAnchor = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    check('anchor: the link scrolls its target to the top of the scroll area', anchor.hash === '#collections' && Math.abs(anchor.targetTop) <= 2 && anchor.scrollTop > 0, anchor);
    check('anchor: Tab continues from the target (focus moved with the jump)', focusedAfterAnchor === 'Collection list', { focusedAfterAnchor });

    // Nested scroller scrolls itself.
    const nested = page.getByRole('region', { name: 'Collection list' });
    await nested.scrollIntoViewIfNeeded();
    await settle(page, 600);
    const outerBefore = await top();
    const nb = await nested.boundingBox();
    await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
    await page.mouse.wheel(0, 120);
    await settle(page, 700);
    const nestedTop = await nested.evaluate((el) => el.scrollTop);
    const outerAfter = await top();
    check('nested: wheel over the inner list scrolls the list, not the page', nestedTop > 0 && Math.abs(outerAfter - outerBefore) <= 2, { nestedTop, outerBefore, outerAfter });
    await context.close();
  }

  // ---- Storybook under prefers-reduced-motion ---------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await openStory(page, 'motion-recipes--scroll-driven-hero');
    const wrapper = page.getByRole('region', { name: 'Home' });
    await wrapper.waitFor();
    await settle(page, 600);
    check('reduced: no Lenis on the scroll area', !(await wrapper.evaluate((el) => el.classList.contains('lenis'))));
    await wrapper.hover();
    await page.mouse.wheel(0, 600);
    await settle(page, 600);
    const copy = await page.evaluate(() => {
      const heading = [...document.querySelectorAll('[role="heading"]')].find((h) => h.textContent?.startsWith('Rooms that'));
      return Number(getComputedStyle(heading.parentElement).opacity);
    });
    check('reduced: the hero rests on its first frame and does not scrub', copy === 1, { copy });

    await openStory(page, 'motion-recipes--staggered-bento');
    await settle(page, 400);
    const bento = await page.evaluate(() =>
      [...document.querySelectorAll('img')].map((img) => Number(getComputedStyle(img.closest('[class*="min-h-56"]')).opacity)),
    );
    check('reduced: bento modules are at full opacity without playing', bento.length === 5 && bento.every((o) => o === 1), { bento });

    await openStory(page, 'motion-recipes--image-reveal');
    await settle(page, 400);
    const veil = await page.evaluate(() => {
      const v = document.querySelector('.origin-bottom');
      return v ? getComputedStyle(v).transform : 'missing';
    });
    check('reduced: the image veil is drawn back (scaleY 0)', /matrix\(1, 0, 0, 0,/.test(veil), { veil });

    await openStory(page, 'motion-recipes--drawer');
    await page.getByRole('button', { name: 'Open the menu' }).click();
    await settle(page, 50);
    const panel = await page.getByRole('dialog', { name: 'Shop' }).evaluate((el) => getComputedStyle(el).transform);
    check('reduced: the drawer opens straight to its end state', panel === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(panel), { panel });
    await context.close();
  }

  // ---- Storybook: drawer focus and keyboard (full motion) ---------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await openStory(page, 'motion-recipes--drawer');
    const opener = page.getByRole('button', { name: 'Open the menu' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Shop' });
    await dialog.waitFor();
    await settle(page, 500);
    const inside = await page.evaluate(() => !!document.activeElement?.closest('dialog, [role="dialog"]'));
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('Tab');
    const stillInside = await page.evaluate(() => !!document.activeElement?.closest('dialog, [role="dialog"]'));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    const backOnOpener = await page.evaluate(() => document.activeElement?.textContent?.includes('Open the menu'));
    check('drawer: focus moves in, Tab stays inside, Escape closes and returns focus', inside && stillInside && backOnOpener, { inside, stillInside, backOnOpener });
    await context.close();
  }

  // ---- Storybook: each recipe plays and lands (full motion) ------------------
  {
    const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    const page = await context.newPage();
    const transformOf = (selector) => page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).transform, selector);

    // Shared element: mid-flight the destination is transformed toward the card; then identity.
    await openStory(page, 'motion-recipes--shared-element-card-to-page');
    // Sampled every frame from the press: the first frames are the flight.
    const [flying] = await Promise.all([firstFrame(page), page.getByRole('listitem', { name: 'Form Lounge Chair' }).click()]);
    await page.getByRole('heading', { name: 'Form Lounge Chair' }).waitFor();
    await settle(page, 700);
    const landed = await transformOf('.origin-top-left');
    check('shared element: the product page picture starts over the card and lands in place', flying !== 'none' && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(flying) && /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(landed), { flying, landed });

    // Bento: all five modules end visible.
    await openStory(page, 'motion-recipes--staggered-bento');
    await settle(page, 1200);
    const bento = await page.evaluate(() => [...document.querySelectorAll('img')].map((img) => Number(getComputedStyle(img.closest('[class*="min-h-56"]')).opacity)));
    check('bento: modules rise in and all end at full opacity', bento.length === 5 && bento.every((o) => o === 1), { bento });

    // Image reveal: the veil is drawn back once the frame has been on screen.
    await openStory(page, 'motion-recipes--image-reveal');
    await settle(page, 1000);
    const veil = await transformOf('.origin-bottom');
    check('image reveal: the veil draws back to scaleY 0', /matrix\(1, 0, 0, 0,/.test(veil), { veil });

    // Swatch: two layers while fading, one after; the 3D hook reports the swap.
    await openStory(page, 'motion-recipes--swatch-crossfade');
    await page.getByRole('radio', { name: 'Sage wool' }).click();
    await settle(page, 60);
    const during = await page.evaluate(() => document.querySelectorAll('.absolute.inset-0 img').length);
    const hookDuring = await page.getByTestId('material-swap').textContent();
    await settle(page, 600);
    const after = await page.evaluate(() => document.querySelectorAll('.absolute.inset-0 img').length);
    const hookAfter = await page.getByTestId('material-swap').textContent();
    check('swatch: the new photo fades in over the old, then the old one is dropped', during === 2 && after === 1, { during, after });
    check('swatch: the material hook runs the same swap', /ivory-boucle to sage-wool/.test(hookDuring ?? '') && /sage-wool$/.test(hookAfter ?? ''), { hookDuring, hookAfter });

    // Add to bag: a token is in flight, then gone, and the count reads 1.
    await openStory(page, 'motion-recipes--add-to-bag-travel');
    await page.getByRole('button', { name: 'Add to bag' }).click();
    await settle(page, 80);
    const tokens = await page.evaluate(() => document.querySelectorAll('.rounded-full.bg-accent').length);
    await settle(page, 700);
    const tokensAfter = await page.evaluate(() => document.querySelectorAll('.rounded-full.bg-accent').length);
    const bag = await page.getByText(/^Bag \d+$/).textContent();
    check('add to bag: a token flies, lands and the count updates', tokens === 1 && tokensAfter === 0 && bag === 'Bag 1', { tokens, tokensAfter, bag });

    // Panels: a closed panel opens to its content height, closes and unmounts.
    await openStory(page, 'motion-recipes--expandable-panels');
    const row = page.getByRole('button', { name: 'Materials' });
    // The smallest height seen on any frame after the press: the panel's first frames.
    const [opening] = await Promise.all([
      page.evaluate(() => new Promise((resolve) => {
        let least = Infinity;
        const start = performance.now();
        const sample = () => {
          const body = [...document.querySelectorAll('.overflow-hidden')].find((el) => /^Ivory bouclé, oatmeal linen/.test(el.textContent ?? ''));
          if (body) least = Math.min(least, body.getBoundingClientRect().height);
          if (performance.now() - start < 400) requestAnimationFrame(sample);
          else resolve(least);
        };
        requestAnimationFrame(sample);
      })),
      row.click(),
    ]);
    await settle(page, 500);
    const open = await page.getByText(/^Ivory bouclé, oatmeal linen/).evaluate((el) => el.closest('.overflow-hidden').getBoundingClientRect().height);
    await row.click();
    await settle(page, 600);
    const closed = await page.getByText(/^Ivory bouclé, oatmeal linen/).count();
    check('panels: opens from 0 to its content height, closes and unmounts', opening < open && open > 20 && closed === 0, { opening, open, closed });
    const dims = await page.getByText(/^W 2900 mm/).count();
    check('panels: the panel open in the first render starts open', dims === 1);
    await context.close();
  }

  // ---- Storybook: the configurator's cloth crossfade inside WebGL -------------
  // The scene mixes the old and the new cloth by one uniform that
  // useMaterialSwap().mix() drives (GRAMMAR rule 6, the canvas case). The
  // centre pixel is read back on each frame of the running loop.
  {
    const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    const page = await context.newPage();
    await openStory(page, 'configurator-cloth-crossfade--cloth-crossfade');
    await page.getByTestId('cloth-status').filter({ hasText: 'ready' }).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    const trace = await page.evaluate(async () => {
      const canvas = document.querySelector('[data-testid="cloth-stage"] canvas');
      const gl = canvas.getContext('webgl2');
      const px = () => {
        const p = new Uint8Array(4);
        gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
        return p[0];
      };
      const t0 = performance.now();
      document.querySelector('[aria-label="Charcoal felt"]').click();
      const samples = [];
      while (performance.now() - t0 < 3000) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        samples.push(px());
      }
      return samples;
    });
    const start = trace[0];
    const end = trace[trace.length - 1];
    const between = trace.filter((v) => Math.abs(v - start) > 8 && Math.abs(v - end) > 8);
    check('cloth: the new cloth crossfades in over the old on the model (frames between the two)', Math.abs(start - end) > 40 && between.length >= 2, { start, end, between });
    await context.close();

    // Reduced motion: the loop is stopped and each change draws one frame, so
    // the canvas is read from screenshots; it shows the old cloth, then the new.
    const reduced = await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' });
    const rp = await reduced.newPage();
    const decoder = await reduced.newPage();
    await openStory(rp, 'configurator-cloth-crossfade--cloth-crossfade');
    await rp.getByTestId('cloth-status').filter({ hasText: 'ready' }).waitFor({ timeout: 30000 });
    await settle(rp, 2000);
    const shot = async () => {
      const png = (await rp.getByTestId('cloth-stage').screenshot()).toString('base64');
      return decoder.evaluate(async (data) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        return x.getImageData(img.width >> 1, img.height >> 1, 1, 1).data[0];
      }, png);
    };
    const before = await shot();
    await rp.getByRole('radio', { name: 'Charcoal felt' }).click();
    const seen = [];
    for (let i = 0; i < 12; i += 1) seen.push(await shot());
    await settle(rp, 1500);
    const after = await shot();
    check('cloth reduced: the model shows the old cloth, then the new one, never a mix', Math.abs(before - after) > 40 && seen.every((v) => Math.abs(v - before) <= 8 || Math.abs(v - after) <= 8), { before, after, seen });
    await reduced.close();
  }

  // ---- Storybook: the @acme/ui kit's motion through Kinetrell ---------------
  // Kit components play grammar motions through motion-recipes/kinetic: on web
  // a GSAP timeline or tween on the component's own DOM node.
  {
    const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    await context.addInitScript(PROBE);
    const page = await context.newPage();
    const isIdentity = (t) => /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(t);
    // The preset view is the block's parent: Kinetic view > block > label.
    const presetTransform = (label) =>
      page.getByText(label, { exact: true }).evaluate((el) => getComputedStyle(el.parentElement.parentElement).transform);

    await openStory(page, 'ui-motion-presets--full');
    await page.getByText('SlideUp', { exact: true }).waitFor();
    await settle(page, 30);
    const early = { slide: await presetTransform('SlideUp'), scale: await presetTransform('ScaleIn') };
    await settle(page, 1500);
    const rest = { fade: await presetTransform('FadeIn'), scale: await presetTransform('ScaleIn'), slide: await presetTransform('SlideUp') };
    check('kit: entrance presets start offset and come to rest (FadeIn, ScaleIn, SlideUp)', !isIdentity(early.slide) && !isIdentity(early.scale) && Object.values(rest).every(isIdentity), { early, rest });

    // A loop: the badge status light breathes on GSAP's ticker, and nothing else runs a loop.
    await openStory(page, 'ui-badge--neon');
    const dot = page.locator('[aria-hidden="true"].rounded-full, .rounded-full[aria-hidden]').first();
    await dot.waitFor();
    await page.evaluate(() => {
      const p = window.__motionProbe;
      p.frames = [];
      p.writes = [];
      p.recording = true;
    });
    const samples = [];
    for (let i = 0; i < 6; i += 1) {
      samples.push(Number(await dot.evaluate((el) => getComputedStyle(el).opacity)));
      await settle(page, 180);
    }
    const loops = await page.evaluate(() => {
      const p = window.__motionProbe;
      p.recording = false;
      const counts = new Map();
      for (const f of p.frames) for (const c of f.chains) counts.set(c, (counts.get(c) ?? 0) + 1);
      return { frames: p.frames.length, loops: [...counts].filter(([, n]) => n >= p.frames.length * 0.6).map(([c]) => c) };
    });
    const span = Math.max(...samples) - Math.min(...samples);
    check('kit: the badge status light breathes (opacity moves between samples)', span > 0.2, { samples });
    check('kit: one rAF loop drives it (GSAP ticker)', loops.loops.length === 1 && loops.frames > 20, loops);

    // A transition: the switch thumb slides when toggled and settles on the other side.
    await openStory(page, 'ui-switch--neon');
    const neonSwitch = page.getByRole('switch').first();
    await neonSwitch.waitFor();
    const thumb = () => neonSwitch.evaluate((el) => getComputedStyle(el.firstElementChild).transform);
    const before = await thumb();
    await neonSwitch.click();
    await settle(page, 40);
    const sliding = await thumb();
    await settle(page, 400);
    const after = await thumb();
    check('kit: the switch thumb slides to its other side and stops', before !== sliding && sliding !== after && before !== after, { before, sliding, after });
    await context.close();

    // Reduced motion: the presets are at rest from the first frame.
    const reduced = await browser.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: 'reduce' });
    const rp = await reduced.newPage();
    await openStory(rp, 'ui-motion-presets--full');
    await rp.getByText('SlideUp', { exact: true }).waitFor();
    await settle(rp, 60);
    const still = await Promise.all(
      ['FadeIn', 'ScaleIn', 'SlideUp'].map((label) =>
        rp.getByText(label, { exact: true }).evaluate((el) => getComputedStyle(el.parentElement.parentElement).transform),
      ),
    );
    check('kit reduced: the presets are at rest at once', still.every(isIdentity), { still });
    await reduced.close();
  }

  // ---- The storefront on a production `next start` -----------------------------
  // The shell mounts one SmoothScrollArea scroller="document" and turns it on
  // for the storefront set (packages/app/navigation/smooth-scroll-routes.ts).
  // Lenis on window puts its classes on <html>.
  if (args.web) {
    const web = (path) => `${args.web.replace(/\/$/, '')}${path}`;
    const lenisOn = (page) => page.evaluate(() => document.documentElement.classList.contains('lenis'));
    const isIdentity = (t) => /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(t);
    const product = args.product ?? 'arc-sofa';
    const room = args.room ?? 'soft-forms-living-room';
    const storefront = ['/home', '/shop', `/products/${product}`, `/products/${product}/configure`, '/showroom', `/showroom/${room}`, '/spaces', '/search', '/wishlist', '/bag'];
    const nativeScroll = ['/checkout', '/account', '/account/sign-in', '/inbox'];

    // Motion roots and what the load did to them. A root "plays" when one of
    // its elements is written on three or more separate frames; a one-off
    // write is a timeline setting its first frame. Every property a motion
    // wrote inside a root is collected for the transform-and-opacity rule.
    const LOAD_PROBE = () => {
      const roots = '[data-motion],[data-atelier-motion],[data-atelier-media]';
      const log = { frames: new Map(), props: new Set(), startedAt: performance.now() };
      window.__loadMotion = log;
      // Frame identity without a rAF loop of our own: the document timeline's
      // time is fixed for the whole of one frame.
      const frameNow = () => Math.round(document.timeline.currentTime ?? performance.now());
      new MutationObserver((records) => {
        for (const r of records) {
          const el = r.target;
          if (!(el instanceof HTMLElement)) continue;
          const root = el.closest(roots);
          if (!root) continue;
          const key = root.getAttribute('data-motion') ?? root.getAttribute('data-atelier-motion') ?? `media-${root.getAttribute('data-atelier-media')}`;
          const id = `${key}#${[...document.querySelectorAll(roots)].indexOf(root)}`;
          const perEl = log.frames.get(id) ?? new Map();
          const frames = perEl.get(el) ?? new Set();
          frames.add(frameNow());
          perEl.set(el, frames);
          log.frames.set(id, perEl);
          // Only the properties this write changed: React rendering an image
          // inside a root sets its own layout styles, which are not motion.
          const parse = (text) => new Map((text ?? '').split(';').map((d) => d.split(':').map((x) => x.trim())).filter(([k]) => k));
          const was = parse(r.oldValue);
          const now = parse(el.getAttribute('style'));
          if (was.size === 0) continue; // first style on a newly rendered element
          // The photographs inside a root are React's (next/image swaps its blur
          // placeholder for the photo); no recipe targets an <img> itself.
          if (el.tagName === 'IMG') continue;
          for (const [k, v] of now) if (was.get(k) !== v) log.props.add(k);
        }
      }).observe(document, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['style'] });
    };
    const loadReport = (page) =>
      page.evaluate(() => {
        const log = window.__loadMotion;
        const played = [...log.frames].filter(([, perEl]) => [...perEl.values()].some((frames) => frames.size >= 3)).map(([id]) => id);
        return { played, props: [...log.props].sort() };
      });
    const MOTION_PROPS = new Set(['transform', 'opacity', 'translate', 'rotate', 'scale', 'transform-origin', 'will-change']);
    // Material options carry swatch previews, so the product page uses VisualSelect: a combobox and a listbox.
    const pickOtherMaterial = async (page) => {
      await page.getByRole('combobox').first().click();
      await page.locator('[role="option"][aria-selected="false"]:not([aria-disabled="true"])').first().click();
    };
    const pinned = (page) =>
      page.evaluate(() => [...document.querySelectorAll('.pin-spacer')].reduce((sum, el) => sum + el.getBoundingClientRect().height, 0) / innerHeight);

    // Desktop, full motion: Lenis on the storefront set, one entrance per page, transform and opacity only.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(PROBE);
      await context.addInitScript(LOAD_PROBE);
      const page = await context.newPage();
      const lenisRoutes = {};
      const entrances = {};
      const props = new Set();
      const pins = {};
      for (const path of storefront) {
        await page.goto(web(path), { waitUntil: 'load' });
        // Lenis loads after hydration; give the lazy chunk time on a cold server.
        await page.waitForFunction(() => document.documentElement.classList.contains('lenis'), null, { timeout: 10000 }).catch(() => {});
        await settle(page, 2000);
        const landed = new URL(page.url()).pathname;
        lenisRoutes[path] = { landed, lenis: await lenisOn(page) };
        const r = await loadReport(page);
        entrances[path] = r.played;
        for (const prop of r.props) props.add(prop);
        pins[path] = await pinned(page);
      }
      // A storefront route that redirected (Studio+ gates /spaces for a visitor)
      // is judged on the route it landed on.
      const smoothWhereExpected = Object.entries(lenisRoutes).every(([path, { landed, lenis }]) => lenis === (landed === path || !/^\/(account|checkout|inbox)/.test(landed)));
      check('web: Lenis runs on every storefront route (html.lenis)', smoothWhereExpected, lenisRoutes);
      check('web: one orchestrated entrance per page at most (GRAMMAR rule 8)', Object.values(entrances).every((played) => played.length <= 1), entrances);
      check('web: motion writes transform and opacity only (GRAMMAR rule 6)', [...props].every((prop) => MOTION_PROPS.has(prop)), { props: [...props] });
      check('web: no pinned scroll longer than 2.5 viewport heights (GRAMMAR rule 9)', Object.values(pins).every((vh) => vh <= 2.5), pins);

      const excluded = {};
      for (const path of nativeScroll) {
        await page.goto(web(path), { waitUntil: 'load' });
        await settle(page, 1500);
        excluded[path] = { landed: new URL(page.url()).pathname, lenis: await lenisOn(page) };
      }
      check('web: checkout, account and inbox keep native scroll (no Lenis)', Object.values(excluded).every(({ lenis }) => !lenis), excluded);

      // Client navigation from the storefront into an excluded route turns Lenis off.
      await page.goto(web('/home'), { waitUntil: 'load' });
      await settle(page, 1500);
      const before = await lenisOn(page);
      await page.getByRole('contentinfo').getByRole('link', { name: 'Analytics and privacy' }).click();
      await page.waitForURL('**/account/privacy');
      await settle(page, 800);
      check('web: Lenis turns off on client navigation into /account', before && !(await lenisOn(page)), { before, after: await lenisOn(page) });

      // One loop: Lenis's window.scrollTo and GSAP's writes on the same rAF chain.
      await page.goto(web('/home'), { waitUntil: 'load' });
      await page.locator('[data-motion="bento-reveal"]:visible').first().waitFor({ timeout: 15000 });
      await page.waitForFunction(() => document.documentElement.classList.contains('lenis'), null, { timeout: 10000 });
      await settle(page, 500);
      await page.evaluate(() => window.scrollTo(0, 0));
      // Far enough down that the home bento plays while Lenis scrolls.
      const r = await tickerReport(page, 'main', 12);
      assertSingleTicker('web /home', r);

      // Keyboard keeps the browser's own scroll.
      await page.evaluate(() => window.scrollTo(0, 0));
      await settle(page, 300);
      await page.locator('#main').focus();
      await page.keyboard.press('PageDown');
      await settle(page, 700);
      check('web /home: PageDown scrolls the document', (await page.evaluate(() => scrollY)) > 0);
      await context.close();
    }

    // Recipes on the storefront (full motion).
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();

      // Bento: the displayed tree rises in and every module ends at rest.
      await page.goto(web('/home'), { waitUntil: 'load' });
      const bento = page.locator('[data-motion="bento-reveal"]:visible').first();
      await bento.waitFor({ timeout: 15000 });
      const items = () => bento.evaluate((el) => [...el.querySelectorAll('article, [role="article"]')].map((a) => ({ o: Number(getComputedStyle(a.parentElement).opacity), t: getComputedStyle(a.parentElement).transform })));
      const waiting = await items();
      await bento.scrollIntoViewIfNeeded();
      await settle(page, 120);
      const rising = await items();
      await settle(page, 1200);
      const rest = await items();
      check('bento /home: modules wait below the fold, rise in one after another, and all end at rest',
        waiting.length >= 4 && waiting.every((i) => i.o === 0) && rising.some((i) => i.o > 0 && i.o < 1 || !isIdentity(i.t)) && rest.every((i) => i.o === 1 && isIdentity(i.t)),
        { modules: rest.length, waiting: waiting.map((i) => i.o), rising: rising.map((i) => i.o), rest: rest.map((i) => i.o) });

      // Shared element: a product card's photograph flies to the product page.
      await page.goto(web('/home'), { waitUntil: 'load' });
      const source = page.locator('[data-motion="shared-element-source"]:visible').first();
      await source.waitFor({ timeout: 15000 });
      await source.scrollIntoViewIfNeeded();
      await settle(page, 600);
      const href = await source.evaluate((el) => el.closest('a')?.getAttribute('href'));
      const [flying] = await Promise.all([firstFrame(page), source.click()]);
      await page.waitForURL(`**${href}`);
      const target = page.locator('[data-motion="shared-element"] .origin-top-left').first();
      await target.waitFor();
      await settle(page, 800);
      const landed = await target.evaluate((el) => getComputedStyle(el).transform);
      check('shared element: the card photograph starts over the card and lands on the product page', !isIdentity(flying) && isIdentity(landed), { href, flying, landed });

      // Swatch: choosing another material fades the new cloth in on the packshot.
      await page.goto(web(`/products/${product}`), { waitUntil: 'load' });
      const layers = () => page.evaluate(() => document.querySelectorAll('[data-motion="swatch-crossfade"] > div').length);
      const swatch = page.locator('[data-motion="swatch-crossfade"]').first();
      await swatch.waitFor({ timeout: 15000 });
      await pickOtherMaterial(page);
      await settle(page, 40);
      const during = await layers();
      await settle(page, 600);
      const after = await layers();
      check('swatch: the new material fades in over the old on the packshot, then the old layer goes', during === 2 && after === 1, { during, after });

      // Add to bag: after the bag accepts the line, a token flies to the header count and the count bumps.
      const tokens = () => page.evaluate(() => document.querySelectorAll('[data-motion="bag-travel"] .rounded-full').length);
      const countBefore = await page.getByRole('link', { name: /^Bag|bag/i }).first().getAttribute('aria-label');
      await page.getByRole('button', { name: 'Add to bag' }).click();
      const flew = await page.waitForFunction(() => document.querySelectorAll('[data-motion="bag-travel"] .rounded-full').length > 0, null, { timeout: 15000 }).then(() => true, () => false);
      await settle(page, 700);
      const gone = (await tokens()) === 0;
      const countAfter = await page.getByRole('link', { name: /^Bag|bag/i }).first().getAttribute('aria-label');
      check('add to bag: a token flies from the button, lands on the bag and the count changes', flew && gone && countBefore !== countAfter, { flew, gone, countBefore, countAfter });

      // Image reveal: an editorial photograph below the first screen draws its veil back as it scrolls in.
      await page.goto(web(`/showroom/${room}`), { waitUntil: 'load' });
      const frames = page.locator('[data-motion="image-reveal"]');
      await frames.first().waitFor({ timeout: 15000 });
      await settle(page, 600);
      const veils = () => frames.evaluateAll((els) => els.map((el) => {
        const veil = el.querySelector('.origin-bottom');
        const r = el.getBoundingClientRect();
        return { onScreen: r.top < innerHeight, veil: veil ? getComputedStyle(veil).transform : 'missing' };
      }));
      const atLoad = await veils();
      const below = atLoad.findIndex((v) => !v.onScreen);
      await frames.nth(Math.max(below, 0)).scrollIntoViewIfNeeded();
      await settle(page, 1200);
      const revealed = (await veils())[Math.max(below, 0)];
      check('image reveal: frames on the first screen are never veiled; one below it is veiled until it scrolls in, then drawn back',
        atLoad.filter((v) => v.onScreen).every((v) => /matrix\(1, 0, 0, 0,/.test(v.veil)) && below >= 0 && /matrix\(1, 0, 0, 1,/.test(atLoad[below].veil) && /matrix\(1, 0, 0, 0,/.test(revealed.veil),
        { atLoad, revealed });
      await context.close();
    }

    // Phone with touch: the document keeps the platform's scroll, no Lenis.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      await page.goto(web('/home'), { waitUntil: 'load' });
      await settle(page, 1500);
      check('web touch: no Lenis on a coarse pointer (touch keeps native scroll)', !(await lenisOn(page)));
      await context.close();
    }

    // Reduced motion: no Lenis, nothing travels, each recipe at rest at once.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      await page.goto(web('/home'), { waitUntil: 'load' });
      await settle(page, 1500);
      check('web reduced: no Lenis on /home', !(await lenisOn(page)));

      const bento = page.locator('[data-motion="bento-reveal"]:visible').first();
      await bento.waitFor({ timeout: 15000 });
      await bento.scrollIntoViewIfNeeded();
      await settle(page, 50);
      const still = await bento.evaluate((el) => [...el.querySelectorAll('article, [role="article"]')].map((a) => getComputedStyle(a.parentElement)).map((cs) => cs.opacity === '1' && /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(cs.transform)));
      check('web reduced: bento modules are at rest on arrival', still.length >= 4 && still.every(Boolean), { still });

      const source = page.locator('[data-motion="shared-element-source"]:visible').first();
      await source.scrollIntoViewIfNeeded();
      const href = await source.evaluate((el) => el.closest('a')?.getAttribute('href'));
      await source.click();
      await page.waitForURL(`**${href}`);
      const target = page.locator('[data-motion="shared-element"] .origin-top-left').first();
      await target.waitFor();
      const at = await target.evaluate((el) => getComputedStyle(el).transform);
      check('web reduced: the product photograph is in place on arrival (no flight)', isIdentity(at), { at });

      await pickOtherMaterial(page);
      await settle(page, 50);
      const layers = await page.evaluate(() => document.querySelectorAll('[data-motion="swatch-crossfade"] > div').length);
      check('web reduced: the material changes in one step (one layer)', layers === 1, { layers });

      let sawToken = false;
      await page.exposeFunction('__sawToken', () => { sawToken = true; });
      await page.evaluate(() => new MutationObserver(() => {
        if (document.querySelector('[data-motion="bag-travel"] .rounded-full')) window.__sawToken();
      }).observe(document.body, { subtree: true, childList: true }));
      const countBefore = await page.getByRole('link', { name: /^Bag|bag/i }).first().getAttribute('aria-label');
      await page.getByRole('button', { name: 'Add to bag' }).click();
      await page.waitForFunction((before) => [...document.querySelectorAll('a')].some((a) => /bag/i.test(a.getAttribute('aria-label') ?? '') && a.getAttribute('aria-label') !== before), countBefore, { timeout: 15000 }).catch(() => {});
      await settle(page, 300);
      const countAfter = await page.getByRole('link', { name: /^Bag|bag/i }).first().getAttribute('aria-label');
      const tokenVisible = sawToken && (await page.evaluate(() => {
        const t = document.querySelector('[data-motion="bag-travel"] .rounded-full');
        return t ? Number(getComputedStyle(t.parentElement).opacity) > 0 : false;
      }));
      check('web reduced: add to bag updates the count with no token in flight', countBefore !== countAfter && !tokenVisible, { countBefore, countAfter, sawToken });

      await page.goto(web(`/showroom/${room}`), { waitUntil: 'load' });
      const frames = page.locator('[data-motion="image-reveal"]');
      await frames.first().waitFor({ timeout: 15000 });
      await frames.last().scrollIntoViewIfNeeded();
      await settle(page, 50);
      const veils = await frames.evaluateAll((els) => els.map((el) => getComputedStyle(el.querySelector('.origin-bottom') ?? el).transform));
      check('web reduced: every image reveal veil is already drawn back', veils.every((t) => /matrix\(1, 0, 0, 0,/.test(t)), { veils });
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length }, null, 0));
process.exit(failed.length ? 1 : 0);
