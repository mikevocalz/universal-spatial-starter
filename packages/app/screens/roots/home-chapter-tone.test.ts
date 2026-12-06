import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeChapterReadingLine, homeChapterToneAt } from './home-chapter-tone.ts';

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

test('a short final chapter can set the tone on a tall viewport, then yield on reverse scroll', () => {
  const viewport = 1920;
  const topsAtBottom = [-300, 1220];
  const tones = ['walnut', 'linen'];
  const at = (remaining: number) => homeChapterToneAt(
    topsAtBottom.length,
    (i) => topsAtBottom[i]! + remaining,
    (i) => tones[i],
    homeChapterReadingLine(viewport, remaining),
  );
  assert.equal(homeChapterReadingLine(viewport, 1000), viewport * 0.52);
  assert.equal(at(450), 'walnut');
  assert.equal(at(0), 'linen');
  assert.equal(at(450), 'walnut');
});
