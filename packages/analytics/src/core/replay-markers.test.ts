import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REPLAY_BLOCK, REPLAY_BLOCK_SELECTOR, REPLAY_MASK, REPLAY_MASK_SELECTOR } from './replay-markers.ts';

/** The attribute react-native-web writes for each dataSet key: `data-` plus the key in kebab case. */
function attributes(marker: object): string[] {
  const dataSet = (marker as { dataSet: Record<string, string> }).dataSet;
  return Object.keys(dataSet).map((key) => `data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
}

test('the mask marker becomes an attribute the mask selector matches', () => {
  for (const attr of attributes(REPLAY_MASK)) assert.ok(REPLAY_MASK_SELECTOR.includes(`[${attr}]`), attr);
});

test('the block marker becomes an attribute the block selector matches', () => {
  for (const attr of attributes(REPLAY_BLOCK)) assert.ok(REPLAY_BLOCK_SELECTOR.includes(`[${attr}]`), attr);
});

test('marker values are strings, because react-native-web skips null values', () => {
  for (const marker of [REPLAY_MASK, REPLAY_BLOCK]) {
    for (const value of Object.values((marker as { dataSet: Record<string, unknown> }).dataSet)) {
      assert.equal(typeof value, 'string');
    }
  }
});
