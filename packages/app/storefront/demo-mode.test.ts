import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAtelierDemo } from './demo-mode.ts';

test('uses the enabled or disabled server mode when building web prices', () => {
  assert.equal(resolveAtelierDemo({ server: 'true', publicWeb: 'false' }), true);
  assert.equal(resolveAtelierDemo({ server: 'false', publicWeb: 'true' }), false);
  assert.equal(resolveAtelierDemo({ server: 'yes', publicWeb: 'true' }), false);
});

test('the actual storefront document keeps browser cart mode aligned with its server', () => {
  assert.equal(resolveAtelierDemo({ webDocument: 'true', publicWeb: 'false' }), true);
  assert.equal(resolveAtelierDemo({ webDocument: 'false', publicWeb: 'true' }), false);
  assert.equal(resolveAtelierDemo({ webDocument: null, native: 'true' }), true);
  assert.equal(resolveAtelierDemo({}), false);
});
