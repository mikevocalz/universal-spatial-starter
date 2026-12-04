import assert from 'node:assert/strict';
import test from 'node:test';
import { typeRamp, typeScale } from '@acme/theme';
import { tv } from 'tailwind-variants/lite';
import { TYPE_SCALE_TV } from './type-scale.ts';

const withColour = tv({ base: 'font-sans text-text' }, TYPE_SCALE_TV);

test('every display step and type-ramp step survives a colour class after it', () => {
  for (const step of [...Object.keys(typeScale), ...Object.keys(typeRamp)]) {
    const out = withColour({ className: `text-${step} text-primary` }).split(' ');
    assert.ok(out.includes(`text-${step}`), `text-${step} was dropped: ${out.join(' ')}`);
    assert.ok(out.includes('text-primary'), `text-primary was dropped: ${out.join(' ')}`);
    assert.ok(!out.includes('text-text'), `text-text should lose to text-primary: ${out.join(' ')}`);
  }
});

test('two sizes still merge: the later type-ramp step wins', () => {
  const out = withColour({ className: 'text-type-body text-type-caption' }).split(' ');
  assert.ok(out.includes('text-type-caption') && !out.includes('text-type-body'), out.join(' '));
  const mixed = withColour({ className: 'text-sm text-type-title' }).split(' ');
  assert.ok(mixed.includes('text-type-title') && !mixed.includes('text-sm'), mixed.join(' '));
});

test('tagged font sizes preserve dynamic config merge semantics', async () => {
  const { tv: configured } = await import('tailwind-variants/config');
  const expected = configured({ base: 'font-sans text-text' }, {
    twMergeConfig: {
      extend: {
        classGroups: { 'font-size': [{ text: [...Object.keys(typeScale), ...Object.keys(typeRamp)] }] },
      },
    },
  });
  const steps = [...Object.keys(typeScale), ...Object.keys(typeRamp)].map((step) => `text-${step}`);
  for (const a of steps) {
    for (const b of [...steps, 'text-sm', 'text-[length:var(--size)]', 'text-red-500', 'leading-7']) {
      for (const prefix of ['', 'sm:', 'dark:hover:', 'data-[slot:label]:', '!']) {
        for (const className of [
          `${prefix}${a} ${prefix}${b}`,
          `${prefix}${b} ${prefix}${a}`,
          `${prefix}${a}/7 ${prefix}${b}`,
          `${prefix}${a}! ${prefix}${b}!`,
          `${prefix}${a} ${prefix}${b}!`,
          `${prefix}${a} text-[length:var(--acme-size-0)] ${prefix}${b}`,
        ]) {
          assert.equal(withColour({ className }), expected({ className }), className);
        }
      }
    }
  }
});

test('typography slot overrides keep the configured merge precedence', async () => {
  const parts = {
    slots: { base: 'tracking-wide text-text', label: 'text-type-body text-text-muted' },
    variants: { compact: { true: { label: 'text-type-caption text-primary' } } },
    compoundVariants: [{ compact: true, className: { label: 'text-type-label' } }],
  } as const;
  const { tv: configured } = await import('tailwind-variants/config');
  const browser = tv(parts, TYPE_SCALE_TV);
  const original = configured(parts, {
    twMergeConfig: {
      extend: { classGroups: { 'font-size': [{ text: [...Object.keys(typeScale), ...Object.keys(typeRamp)] }] } },
    },
  });
  for (const compact of [true, false]) {
    const className = 'text-type-title text-text md:text-display-lg md:text-text-muted';
    assert.equal(browser({ compact }).label({ className }), original({ compact }).label({ className }));
  }
});
