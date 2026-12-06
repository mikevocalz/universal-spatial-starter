import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeChapterToneAt } from './home-chapter-tone.ts';

test('keeps the chapter tone through spaces, scroll jumps, and reverse scrolling', () => {
  const starts = [300, 1400, 1900];
  const tones = ['walnut', 'linen', 'paper'];
  const at = (line: number) => homeChapterToneAt(starts.length, (i) => starts[i]!, (i) => tones[i], line);
  assert.deepEqual(
    [299, 300, 1399, 1400, 2200, 1400, 299].map(at),
    ['paper', 'walnut', 'walnut', 'linen', 'paper', 'linen', 'paper'],
  );
});

test('keeps the default ground when no chapters are present', () => {
  assert.equal(homeChapterToneAt(0, () => { throw new Error('No chapter'); }, () => undefined, 300), 'paper');
});
