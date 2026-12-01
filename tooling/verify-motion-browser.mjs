#!/usr/bin/env node
// Real-browser checks for the web motion layer (docs/motion/GRAMMAR.md):
// one requestAnimationFrame loop drives GSAP and Lenis, and Lenis leaves
// keyboard, assistive-technology, anchor and nested scrolling intact.
//
//   node tooling/verify-motion-browser.mjs --storybook http://127.0.0.1:6106 [--web http://127.0.0.1:3106]
//
// --storybook is a served storybook-static (the Motion/Recipes stories);
// --web is the origin of a running `next start` of apps/web built with labs
// on (`ATELIER_LABS=1`). The web single-loop proof runs on the Showcase at
// /labs/showcase: `/` was the Showcase until the storefront took the root
// (docs/evidence/REDESIGN/DECISIONS-platform.md P1), and the Showcase is still
// the route whose scroll area is SmoothScrollArea with ScrollHero in it. When
// the storefront routes mount SmoothScrollArea (prompt §3.1), the motion lane
// points this proof at `/` as well. Prints one line per check and a JSON
// summary; exits 1 on any failure.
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

async function tickerReport(page, wrapperSelector) {
  await page.evaluate(() => {
    const p = window.__motionProbe;
    p.frames = [];
    p.writes = [];
    p.recording = true;
  });
  const box = await page.locator(wrapperSelector).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(200, box.height / 2));
  for (let i = 0; i < 4; i += 1) {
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
    await page.goto(story('motion-recipes--scroll-driven-hero'));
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
    await page.goto(story('motion-recipes--scroll-driven-hero'));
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

    await page.goto(story('motion-recipes--staggered-bento'));
    await settle(page, 400);
    const bento = await page.evaluate(() =>
      [...document.querySelectorAll('img')].map((img) => Number(getComputedStyle(img.closest('[class*="min-h-56"]')).opacity)),
    );
    check('reduced: bento modules are at full opacity without playing', bento.length === 5 && bento.every((o) => o === 1), { bento });

    await page.goto(story('motion-recipes--image-reveal'));
    await settle(page, 400);
    const veil = await page.evaluate(() => {
      const v = document.querySelector('.origin-bottom');
      return v ? getComputedStyle(v).transform : 'missing';
    });
    check('reduced: the image veil is drawn back (scaleY 0)', /matrix\(1, 0, 0, 0,/.test(veil), { veil });

    await page.goto(story('motion-recipes--drawer'));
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
    await page.goto(story('motion-recipes--drawer'));
    const opener = page.getByRole('button', { name: 'Open the menu' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Shop' });
    await dialog.waitFor();
    await settle(page, 500);
    const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('Tab');
    const stillInside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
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
    await page.goto(story('motion-recipes--shared-element-card-to-page'));
    await page.getByRole('listitem', { name: 'Form Lounge Chair' }).click();
    await page.getByRole('heading', { name: 'Form Lounge Chair' }).waitFor();
    await settle(page, 60);
    const flying = await transformOf('.origin-top-left');
    await settle(page, 700);
    const landed = await transformOf('.origin-top-left');
    check('shared element: the product page picture starts over the card and lands in place', flying !== 'none' && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(flying) && /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(landed), { flying, landed });

    // Bento: all five modules end visible.
    await page.goto(story('motion-recipes--staggered-bento'));
    await settle(page, 1200);
    const bento = await page.evaluate(() => [...document.querySelectorAll('img')].map((img) => Number(getComputedStyle(img.closest('[class*="min-h-56"]')).opacity)));
    check('bento: modules rise in and all end at full opacity', bento.length === 5 && bento.every((o) => o === 1), { bento });

    // Image reveal: the veil is drawn back once the frame has been on screen.
    await page.goto(story('motion-recipes--image-reveal'));
    await settle(page, 1000);
    const veil = await transformOf('.origin-bottom');
    check('image reveal: the veil draws back to scaleY 0', /matrix\(1, 0, 0, 0,/.test(veil), { veil });

    // Swatch: two layers while fading, one after; the 3D hook reports the swap.
    await page.goto(story('motion-recipes--swatch-crossfade'));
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
    await page.goto(story('motion-recipes--add-to-bag-travel'));
    await page.getByRole('button', { name: 'Add to bag' }).click();
    await settle(page, 80);
    const tokens = await page.evaluate(() => document.querySelectorAll('.rounded-full.bg-accent').length);
    await settle(page, 700);
    const tokensAfter = await page.evaluate(() => document.querySelectorAll('.rounded-full.bg-accent').length);
    const bag = await page.getByText(/^Bag \d+$/).textContent();
    check('add to bag: a token flies, lands and the count updates', tokens === 1 && tokensAfter === 0 && bag === 'Bag 1', { tokens, tokensAfter, bag });

    // Panels: a closed panel opens to its content height, closes and unmounts.
    await page.goto(story('motion-recipes--expandable-panels'));
    const row = page.getByRole('button', { name: 'Materials' });
    await row.click();
    await settle(page, 40);
    const opening = await page.getByText(/^Ivory bouclé, oatmeal linen/).evaluate((el) => el.closest('.overflow-hidden').getBoundingClientRect().height);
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

    await page.goto(story('ui-motion-presets--full'));
    await page.getByText('SlideUp', { exact: true }).waitFor();
    await settle(page, 30);
    const early = { slide: await presetTransform('SlideUp'), scale: await presetTransform('ScaleIn') };
    await settle(page, 1500);
    const rest = { fade: await presetTransform('FadeIn'), scale: await presetTransform('ScaleIn'), slide: await presetTransform('SlideUp') };
    check('kit: entrance presets start offset and come to rest (FadeIn, ScaleIn, SlideUp)', !isIdentity(early.slide) && !isIdentity(early.scale) && Object.values(rest).every(isIdentity), { early, rest });

    // A loop: the badge status light breathes on GSAP's ticker, and nothing else runs a loop.
    await page.goto(story('ui-badge--neon'));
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
    await page.goto(story('ui-switch--neon'));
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
    await rp.goto(story('ui-motion-presets--full'));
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

  // ---- The web app's Showcase (labs) ---------------------------------------------
  if (args.web) {
    const showcase = new URL('/labs/showcase', args.web).href;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(PROBE);
    const page = await context.newPage();
    await page.goto(showcase);
    const wrapper = page.getByRole('region', { name: 'Showcase' });
    await wrapper.waitFor();
    await settle(page, 1200);
    check('web /labs/showcase: Lenis is mounted on the Showcase scroll area', await wrapper.evaluate((el) => el.classList.contains('lenis')));
    assertSingleTicker('web /labs/showcase', await tickerReport(page, '[aria-label="Showcase"]'));
    await wrapper.focus();
    await page.keyboard.press('Home');
    await settle(page, 700);
    await page.keyboard.press('PageDown');
    await settle(page, 700);
    check('web /labs/showcase: PageDown scrolls the Showcase', (await wrapper.evaluate((el) => el.scrollTop)) > 0);
    await context.close();

    const reduced = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const rp = await reduced.newPage();
    await rp.goto(showcase);
    const rw = rp.getByRole('region', { name: 'Showcase' });
    await rw.waitFor();
    await settle(rp, 800);
    check('web /labs/showcase reduced: no Lenis', !(await rw.evaluate((el) => el.classList.contains('lenis'))));
    await reduced.close();
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length }, null, 0));
process.exit(failed.length ? 1 : 0);
