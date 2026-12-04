import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSearchDebounce } from './search-debounce.ts';

test('delivers only the latest query after the full wait', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const hits: string[] = [];
  const debounce = createSearchDebounce();
  debounce.schedule(() => hits.push('cha'), 200);
  t.mock.timers.tick(150);
  debounce.schedule(() => hits.push('chair'), 200);
  t.mock.timers.tick(199);
  assert.equal(hits.length, 0);
  t.mock.timers.tick(1);
  assert.deepEqual(hits, ['chair']);
});

test('clear or unmount discards pending text and a new query still works', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const hits: string[] = [];
  const debounce = createSearchDebounce();
  debounce.schedule(() => hits.push('old'), 200);
  debounce.cancel();
  t.mock.timers.tick(1000);
  assert.equal(hits.length, 0);
  debounce.schedule(() => hits.push('new'), 200);
  t.mock.timers.tick(200);
  assert.deepEqual(hits, ['new']);
});
