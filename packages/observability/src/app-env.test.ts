import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAppEnv, resolveAppEnv } from './app-env.ts';

test('takes the first valid candidate', () => {
  assert.equal(resolveAppEnv([undefined, 'staging', 'production'], 'development'), 'staging');
});

test('ignores unknown values instead of trusting them', () => {
  assert.equal(resolveAppEnv(['prod', ' Staging', ''], 'production'), 'production');
  assert.equal(isAppEnv('prod'), false);
});

test('trims whitespace from host settings', () => {
  assert.equal(resolveAppEnv([' staging '], 'development'), 'staging');
});
