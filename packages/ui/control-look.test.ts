import assert from 'node:assert/strict';
import test from 'node:test';
import { palette } from '@acme/theme';
import {
  CHIP_FACE, CONTROL_BASE, CONTROL_HEIGHT, CONTROL_SQUARE, FIELD_FACE, FOCUS_RING, LINK_TEXT, LOOK_FACE,
  cutCorner, layoutClasses, lookClasses, outerLayout,
} from './control-look.ts';
import { DISABLED_FRAME_TONE, cutTone, frameTone } from './control-cut.ts';

const RADIUS = /\brounded-(none|full|\[|xl|2xl|3xl|4xl|soft|card|sheet)/;

test('every button face takes the control radius and no other', () => {
  assert.match(CONTROL_BASE, /\brounded-control\b/);
  assert.match(FIELD_FACE.input, /\brounded-control\b/);
  assert.match(CHIP_FACE.base, /\brounded-control\b/);
  for (const classes of [CONTROL_BASE, FIELD_FACE.input, CHIP_FACE.base, ...Object.values(LOOK_FACE).map((l) => l.face)]) {
    assert.doesNotMatch(classes, RADIUS, classes);
  }
});

test('one height per size, shared by the button heights and the icon square', () => {
  assert.deepEqual(CONTROL_HEIGHT, { sm: 'min-h-9', md: 'min-h-11', lg: 'min-h-12' });
  assert.deepEqual(CONTROL_SQUARE, { sm: 'h-9 w-9', md: 'h-11 w-11', lg: 'h-12 w-12' });
});

test('solid is the CTA colour; outline and ghost write in text', () => {
  assert.match(LOOK_FACE.solid.face, /\bbg-cta\b/);
  assert.equal(LOOK_FACE.solid.label, 'text-on-cta');
  assert.match(LOOK_FACE.outline.face, /\bborder-border-strong\b/);
  assert.equal(LOOK_FACE.outline.label, 'text-text');
  assert.match(LOOK_FACE.ghost.face, /\bborder-transparent\b/);
  assert.equal(LOOK_FACE.ghost.label, 'text-text');
});

test('one pressed state and one focus ring across the looks', () => {
  assert.match(CONTROL_BASE, /active:scale-\[0\.98\]/);
  assert.ok(CONTROL_BASE.includes(FOCUS_RING));
  assert.match(FOCUS_RING, /ring-focus/);
  for (const look of Object.values(LOOK_FACE)) assert.doesNotMatch(look.face, /ring-/);
});

test('accent never paints a button, a field or a link', () => {
  for (const classes of [...Object.values(LOOK_FACE).flatMap((l) => [l.face, l.label]), FIELD_FACE.input, LINK_TEXT]) {
    assert.doesNotMatch(classes, /\b(bg|text|border)-accent\b/, classes);
  }
  assert.match(CHIP_FACE.selected, /\bborder-accent\b/);
});

test('links are ink with an underline', () => {
  assert.match(LINK_TEXT, /\btext-text\b/);
  assert.match(LINK_TEXT, /\bunderline\b/);
});

test('disabled drops the CTA fill and mutes the label; destructive swaps to danger', () => {
  assert.doesNotMatch(lookClasses('solid', { disabled: true }).face, /bg-cta/);
  assert.equal(lookClasses('solid', { disabled: true }).label, 'text-text-muted');
  assert.match(lookClasses('solid', { destructive: true }).face, /\bbg-danger\b/);
  assert.equal(lookClasses('ghost', { destructive: true }).label, 'text-danger');
  // Disabled wins over destructive.
  assert.equal(lookClasses('outline', { disabled: true, destructive: true }).label, 'text-text-muted');
});

test('cut is opt-in: off draws the kit face, true cuts the bottom-right', () => {
  assert.equal(cutCorner(undefined), null);
  assert.equal(cutCorner(false), null);
  assert.equal(cutCorner(true), 'bottom-right');
  assert.equal(cutCorner('top-left'), 'top-left');
});

test('cut tones: destructive is apple, then tone, then accent voice, then preset', () => {
  assert.equal(cutTone({}), 'orange');
  assert.equal(cutTone({ preset: 'cobalt' }), 'royal');
  assert.equal(cutTone({ tone: 'leaf', preset: 'cobalt' }), 'leaf');
  assert.equal(cutTone({ destructive: true, tone: 'leaf' }), 'apple');
  assert.equal(cutTone({ accent: true }), 'royal');
  assert.equal(cutTone({ accent: true, preset: 'cobalt' }), 'carolina');
  assert.equal(cutTone({ accent: true, tone: 'leaf' }), 'leaf');
});

test('brick outlines lift to the control-border step', () => {
  assert.equal(frameTone('outline', 'brick'), palette.orange[700]);
  assert.equal(frameTone('solid', 'brick'), palette.orange[800]);
  assert.equal(frameTone('outline', 'royal'), 'royal');
  assert.equal(DISABLED_FRAME_TONE, palette.ink[700]);
});

test('layoutClasses keeps only the classes that size the control in its parent', () => {
  assert.equal(layoutClasses(undefined), '');
  assert.equal(layoutClasses('flex-1'), 'flex-1');
  assert.equal(layoutClasses('flex-[2]'), 'flex-[2]');
  assert.equal(layoutClasses('w-full opacity-50'), 'w-full');
  assert.equal(layoutClasses('mt-2 self-stretch flex-row'), 'self-stretch');
});

test('outerLayout lets a caller align the button', () => {
  assert.equal(outerLayout(undefined), 'self-start');
  assert.equal(outerLayout('flex-1 mt-2'), 'self-start flex-1');
  assert.equal(outerLayout('self-end'), 'self-end');
});
