import assert from 'node:assert/strict';
import test from 'node:test';
import { contrastRatio } from './contrast.ts';
import { directions } from './tokens.ts';

// Every text pair the /labs/directions screens draw, per direction (WCAG 2.2 AA).
const TEXT_PAIRS = [
  ['ink', 'ground'],
  ['ink', 'raised'],
  ['ink', 'well'],
  ['muted', 'ground'],
  ['muted', 'raised'],
  ['on-accent', 'accent'],
  ['accent-ink', 'ground'],
  ['accent-ink', 'raised'],
] as const;

for (const [id, { colors }] of Object.entries(directions)) {
  test(`${id}: every text pair holds 4.5:1`, () => {
    const failing = TEXT_PAIRS.map(([fg, bg]) => ({ pair: `${fg} on ${bg}`, ratio: contrastRatio(colors[fg], colors[bg]) })).filter(
      ({ ratio }) => ratio < 4.5,
    );
    assert.deepEqual(failing, []);
  });

  test(`${id}: the selection ring and focus outline hold 3:1 against the ground (WCAG 1.4.11)`, () => {
    assert.ok(contrastRatio(colors['accent-ink'], colors.ground) >= 3);
    assert.ok(contrastRatio(colors.ink, colors.ground) >= 3);
  });
}
