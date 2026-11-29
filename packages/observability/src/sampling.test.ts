import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SAMPLING, parseRate, resolveSampling } from './sampling.ts';

test('defaults differ per environment', () => {
  assert.deepEqual(resolveSampling('development'), { traces: 1, profiles: 1 });
  assert.deepEqual(resolveSampling('staging'), { traces: 0.5, profiles: 0.5 });
  assert.deepEqual(resolveSampling('production'), DEFAULT_SAMPLING.production);
});

test('valid overrides win', () => {
  assert.deepEqual(resolveSampling('production', { traces: '0.25', profiles: '0' }), { traces: 0.25, profiles: 0 });
});

test('invalid overrides fall back to the default', () => {
  for (const value of ['', ' ', 'abc', '-0.1', '1.5', 'NaN', 'Infinity']) {
    assert.equal(parseRate(value), undefined, value);
  }
  assert.deepEqual(resolveSampling('staging', { traces: '2', profiles: 'x' }), { traces: 0.5, profiles: 0.5 });
});
