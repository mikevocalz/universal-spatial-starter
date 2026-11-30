import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveEffectiveScheme } from './effective-scheme.web.ts';

test('explicit web theme takes precedence over the OS', () => {
  assert.equal(resolveEffectiveScheme('dark', false), 'dark');
  assert.equal(resolveEffectiveScheme('light', true), 'light');
});

test('system, absent and unrecognized web preferences follow the OS', () => {
  for (const preference of ['system', null, 'lightish']) {
    assert.equal(resolveEffectiveScheme(preference, true), 'dark');
    assert.equal(resolveEffectiveScheme(preference, false), 'light');
  }
});
