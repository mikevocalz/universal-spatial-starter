import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { contrastRatio } from '../contrast.ts';
import { direction } from './a.ts';

type Role = keyof typeof direction.colors;
const c = direction.colors;

// [foreground, background, threshold]: text 4.5:1, focus ring and rules that carry meaning 3:1.
const PAIRS: readonly [Role, Role, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface-raised', 4.5],
  ['text', 'surface-sunken', 4.5],
  ['text-muted', 'bg', 4.5],
  ['text-muted', 'surface-raised', 4.5],
  ['text-muted', 'surface-sunken', 4.5],
  ['text-secondary', 'bg', 4.5],
  ['accent', 'bg', 4.5],
  ['accent', 'surface-raised', 4.5],
  ['on-cta', 'cta', 4.5],
  ['on-accent', 'accent', 4.5],
  ['text-inverse', 'text', 4.5],
  ['focus', 'bg', 3],
  ['focus', 'surface-raised', 3],
  ['border-strong', 'bg', 3],
  ['cta', 'bg', 3],
];

for (const mode of ['light', 'dark'] as const) {
  test(`direction a holds every text and control pair in ${mode}`, () => {
    for (const [fg, bg, min] of PAIRS) {
      const ratio = contrastRatio(c[fg][mode], c[bg][mode]);
      assert.ok(ratio >= min, `${fg} on ${bg} (${mode}) is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  });
}

test('a.css is generated from a.ts', () => {
  const css = readFileSync(new URL('./a.css', import.meta.url), 'utf8');
  for (const [role, { light, dark }] of Object.entries(c)) {
    assert.ok(css.includes(`--color-${role}: light-dark(${light}, ${dark});`), `a.css is stale for ${role}: run node directions/build.mjs`);
  }
});
