import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARD_DEPTH, RADIUS_STEPS, badgeLegacyLook, initialsOf, litWindow, nestedRadius, skylineHeights, splitCardClasses, withoutTextColour,
} from './surface-look.ts';

test('splitCardClasses: content classes stay on the face, layout classes go to the box', () => {
  assert.deepEqual(splitCardClasses('gap-4'), { outer: '', inner: 'gap-4' });
  assert.deepEqual(splitCardClasses('md:flex-1 gap-3 p-2'), { outer: 'md:flex-1', inner: 'gap-3 p-2' });
  assert.deepEqual(splitCardClasses('w-full max-w-md mt-4 self-start'), { outer: 'w-full max-w-md mt-4 self-start', inner: '' });
  assert.deepEqual(splitCardClasses('flex-row items-center'), { outer: '', inner: 'flex-row items-center' });
  assert.deepEqual(splitCardClasses(undefined), { outer: '', inner: '' });
});

test('CARD_DEPTH: flat drops the plate, raised steps furthest', () => {
  assert.equal(CARD_DEPTH.flat, 0);
  assert.ok(CARD_DEPTH.raised > CARD_DEPTH.card);
});

test('badgeLegacyLook maps every legacy tone onto a brand tone', () => {
  assert.deepEqual(badgeLegacyLook('success'), { tone: 'leaf', fill: 'solid' });
  assert.deepEqual(badgeLegacyLook('danger'), { tone: 'apple', fill: 'solid' });
  assert.deepEqual(badgeLegacyLook('info'), { tone: 'carolina', fill: 'solid' });
  assert.deepEqual(badgeLegacyLook('accent'), { tone: 'royal', fill: 'solid' });
  assert.deepEqual(badgeLegacyLook('neutral'), { tone: 'white', fill: 'outline' });
  assert.deepEqual(badgeLegacyLook('primary'), { tone: 'preset', fill: 'solid' });
});

test('initialsOf keeps two initials', () => {
  assert.equal(initialsOf('ana maria lopez'), 'AM');
  assert.equal(initialsOf('  Jo  '), 'J');
  assert.equal(initialsOf(''), '');
});

test('skylineHeights is stable and offset per row', () => {
  assert.deepEqual(skylineHeights(0), skylineHeights(0));
  assert.notDeepEqual(skylineHeights(0), skylineHeights(1));
  assert.equal(skylineHeights(3, 12).length, 12);
  for (const h of skylineHeights(2, 14)) assert.ok(h > 0 && h <= 100);
});

test('litWindow lights a sparse, fixed set', () => {
  const lit = Array.from({ length: 10 }, (_, b) => litWindow(0, b)).filter(Boolean).length;
  assert.ok(lit > 0 && lit < 10);
});

test('withoutTextColour drops colour utilities but keeps sizes', () => {
  assert.equal(withoutTextColour('text-text-muted h-6 w-6'), 'h-6 w-6');
  assert.equal(withoutTextColour('text-lg dark:text-ink-50 text-center'), 'text-lg text-center');
});

test('nestedRadius: inner corner is the outer radius minus the gap, snapped down, never square', () => {
  assert.equal(nestedRadius(10, 0), 'rounded-lg');
  assert.equal(nestedRadius(10, 2), 'rounded-md');
  assert.equal(nestedRadius(10, 4), 'rounded-sm');
  assert.equal(nestedRadius(10, 6), 'rounded-sm');
  assert.equal(nestedRadius(10, 8), 'rounded-xs');
  assert.equal(nestedRadius(10, 24), 'rounded-xs');
  assert.equal(nestedRadius(8, 4), 'rounded-sm');
});

test('RADIUS_STEPS mirror the theme radius scale', async () => {
  const { radius } = await import('../theme/tokens.ts');
  const rem = (v: string) => Number.parseFloat(v) * 16;
  for (const step of RADIUS_STEPS) {
    const name = step.className.replace('rounded-', '') as keyof typeof radius;
    assert.equal(rem(radius[name]), step.px, step.className);
  }
});
