import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMotion, evaluateMotion } from 'kinetrell/core';
import { kineticMotion } from '@acme/theme';
import {
  bagBumpMotion,
  bagTravelMotion,
  bentoRevealMotion,
  bentoTarget,
  compiledBagBump,
  compiledSwatchCrossfade,
  disclosureMotion,
  drawerMotion,
  imageRevealMotion,
  materialBlendMotion,
  mediaFrameMotion,
  pageMotionLimits,
  pageMotionProblems,
  reducedRest,
  scrollHeroMotion,
  sharedElementMotion,
  sharedElementRest,
  swatchCrossfadeMotion,
} from './grammar.ts';
import { centerDelta, flipFrom, isMeasurable, type Rect } from './geometry.ts';

const card: Rect = { x: 24, y: 300, width: 160, height: 200 };
const hero: Rect = { x: 0, y: 64, width: 400, height: 500 };
const button: Rect = { x: 200, y: 700, width: 120, height: 48 };
const bag: Rect = { x: 350, y: 12, width: 32, height: 32 };

const end = (motion: Parameters<typeof compileMotion>[0]) => {
  const c = compileMotion(motion);
  return evaluateMotion(c, c.durationMs);
};
const start = (motion: Parameters<typeof compileMotion>[0]) => evaluateMotion(compileMotion(motion), 0);

test('every duration in the grammar is a kinetic token', () => {
  const tokens = new Set<number>(Object.values(kineticMotion.duration));
  const all = [
    sharedElementMotion(card, hero),
    bentoRevealMotion(5),
    imageRevealMotion,
    swatchCrossfadeMotion,
    materialBlendMotion,
    bagTravelMotion(button, bag),
    bagBumpMotion,
    drawerMotion,
    disclosureMotion,
    scrollHeroMotion,
    mediaFrameMotion.editorial,
    mediaFrameMotion.gallery,
    mediaFrameMotion.card,
  ];
  for (const motion of all) {
    for (const track of motion.tracks) assert.ok(tokens.has(track.durationMs), `${motion.id}: ${track.durationMs}ms is not a token`);
  }
});

test('no recipe eases in', () => {
  for (const ease of Object.values(kineticMotion.ease)) assert.ok(!ease.endsWith('.in'), ease);
});

test('shared element starts over the card and lands at identity', () => {
  const s = start(sharedElementMotion(card, hero)).element!;
  assert.deepEqual(s, { ...flipFrom(card, hero), opacity: 1 });
  assert.equal(s.x, 24);
  assert.equal(s.y, 236);
  assert.equal(s.scaleX, 0.4);
  assert.equal(s.scaleY, 0.4);
  assert.deepEqual(end(sharedElementMotion(card, hero)).element, { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 });
  assert.deepEqual(end(sharedElementMotion(card, hero)).element, end(sharedElementRest.visible).element, 'flight ends where rest begins');
  assert.equal(end(sharedElementRest.pending).element!.opacity, 0);
});

test('a zero-area rect is not measurable, so no flight is built from it', () => {
  assert.equal(isMeasurable({ x: 0, y: 0, width: 0, height: 20 }), false);
  assert.equal(isMeasurable(null), false);
  assert.equal(isMeasurable(card), true);
});

test('bento modules start one stagger apart and all finish visible', () => {
  const motion = compileMotion(bentoRevealMotion(4));
  assert.deepEqual(
    motion.tracks.map((t) => t.atMs),
    [0, 1, 2, 3].map((i) => i * kineticMotion.stagger.bento),
  );
  const last = evaluateMotion(motion, motion.durationMs);
  for (let i = 0; i < 4; i += 1) assert.deepEqual(last[bentoTarget(i)], { opacity: 1, y: 0 });
  assert.ok(kineticMotion.stagger.bento >= 50 && kineticMotion.stagger.bento <= 100);
  assert.equal(bentoRevealMotion(4), bentoRevealMotion(4), 'definitions are cached per count');
  assert.throws(() => bentoRevealMotion(0), RangeError);
});

test('image reveal ends with the veil gone and the picture at rest', () => {
  assert.deepEqual(end(imageRevealMotion), { veil: { scaleY: 0 }, image: { scale: 1 } });
});

test('swatch crossfade ends fully on the incoming photo', () => {
  assert.deepEqual(end(swatchCrossfadeMotion), { incoming: { opacity: 1 }, settled: { opacity: 1 } });
  assert.equal(start(swatchCrossfadeMotion).incoming!.opacity, 0);
  assert.equal(compiledSwatchCrossfade.durationMs, kineticMotion.duration.quick);
});

test('material blend runs mix from 0 to 1', () => {
  assert.equal(start(materialBlendMotion).blend!.mix, 0);
  assert.equal(end(materialBlendMotion).blend!.mix, 1);
});

test('bag token travels centre to centre and is gone on landing', () => {
  const motion = bagTravelMotion(button, bag);
  const s = start(motion).token!;
  const e = end(motion).token!;
  const delta = centerDelta(button, bag);
  assert.equal((e.x as number) - (s.x as number), delta.x);
  assert.equal((e.y as number) - (s.y as number), delta.y);
  assert.equal(e.opacity, 0);
  assert.equal(e.scale, kineticMotion.scale.flightEnd);
  assert.equal(compileMotion(motion).durationMs, kineticMotion.duration.standard, 'fade ends with the flight');
});

test('bag bump goes out and comes back to rest', () => {
  const c = compiledBagBump;
  assert.equal(evaluateMotion(c, c.durationMs / 2).count!.scale, kineticMotion.scale.bump);
  assert.equal(evaluateMotion(c, c.durationMs).count!.scale, 1);
});

test('drawer opens to a full scrim and the panel at its edge', () => {
  assert.deepEqual(end(drawerMotion), { scrim: { opacity: 1 }, panel: { xPercent: 0 } });
  assert.deepEqual(start(drawerMotion).panel, { xPercent: kineticMotion.drawer.closedX });
});

test('disclosure opens to its content height', () => {
  assert.deepEqual(end(disclosureMotion).body, { height: 'auto', opacity: 1, y: 0 });
});

test('scroll hero rests on its first frame under reduced motion', () => {
  assert.equal(reducedRest['scroll-hero'], 'pause');
  assert.deepEqual(start(scrollHeroMotion), { media: { yPercent: 0, scale: 1 }, copy: { opacity: 1, y: 0 } });
  for (const [id, rest] of Object.entries(reducedRest)) if (id !== 'scroll-hero') assert.equal(rest, 'finish', id);
});

test('a page keeps to one orchestrated entrance', () => {
  assert.equal(pageMotionLimits.orchestratedEntrances, 1);
  assert.deepEqual(pageMotionProblems({ route: '/home', entrances: ['editorial-settle'] }), []);
  assert.deepEqual(pageMotionProblems({ route: '/home', entrances: [] }), []);
  const [problem] = pageMotionProblems({ route: '/home', entrances: ['editorial-settle', 'bento-reveal'] });
  assert.match(problem ?? '', /\/home: 2 entrances on load/);
});

test('pinned scroll on a page totals at most 2.5 viewport heights', () => {
  assert.equal(pageMotionLimits.pinnedScrollViewports, 2.5);
  assert.deepEqual(pageMotionProblems({ route: '/showroom', entrances: [], pinnedScrollViewports: [1.5, 1] }), []);
  const [problem] = pageMotionProblems({ route: '/showroom', entrances: [], pinnedScrollViewports: [2, 1] });
  assert.match(problem ?? '', /pinned scroll runs 3 viewport heights/);
});


test('media frames settle the photograph to rest, and a card pushes in and back', () => {
  assert.deepEqual(start(mediaFrameMotion.editorial).image, { scale: kineticMotion.scale.imageSettle });
  assert.deepEqual(end(mediaFrameMotion.editorial).image, { scale: 1 });
  assert.deepEqual(end(mediaFrameMotion.gallery).image, { scale: 1 });
  assert.deepEqual(start(mediaFrameMotion.card).image, { scale: 1 });
  assert.deepEqual(end(mediaFrameMotion.card).image, { scale: kineticMotion.scale.imageSettle });
  for (const id of ['media-editorial', 'media-gallery', 'media-card'] as const) assert.equal(reducedRest[id], 'finish');
});
