import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeBentoTargets } from './home-motion-targets.ts';

const key = (index: number) => `module-${index}`;
const tile = (label: string, visible: boolean) => ({ label, getClientRects: () => ({ length: Number(visible) }) });

test('Home reads the active CMS bento tree in rendered order, without animating its hidden counterpart', () => {
  const compact = [tile('room', true), tile('fabric', true), tile('dining', true)];
  const desktop = [tile('dining', false), tile('room', false), tile('fabric', false)];
  const targets = homeBentoTargets([...compact, ...desktop], key);
  assert.deepEqual(Object.keys(targets), ['module-0', 'module-1', 'module-2']);
  assert.deepEqual(Object.values(targets).map(({ label }) => label), ['room', 'fabric', 'dining']);
});

test('Home waits to resolve visibility until animation starts, and skips an unmeasurable BentoGrid', () => {
  let wide = false;
  const compact = { getClientRects: () => ({ length: Number(!wide) }) };
  const desktop = { getClientRects: () => ({ length: Number(wide) }) };
  wide = true;
  assert.equal(homeBentoTargets([compact, desktop], key)['module-0'], desktop);
  assert.deepEqual(homeBentoTargets([tile('empty', false)], key), {});
});
