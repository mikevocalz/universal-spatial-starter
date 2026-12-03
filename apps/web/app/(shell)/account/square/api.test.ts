import assert from 'node:assert/strict';
import { test } from 'node:test';
import { squareAuthorizationDestination, hasSquareGrant, initialSquareScopes, isSquareScopeLocked } from './api.ts';

test('merchant consent only opens the exact Square Sandbox authorization endpoint', () => {
  const good = 'https://connect.squareupsandbox.com/oauth2/authorize?state=fixture';
  assert.equal(squareAuthorizationDestination(good), good);
  for (const bad of ['https://connect.squareup.com/oauth2/authorize', 'https://connect.squareupsandbox.com.evil.test/oauth2/authorize', 'https://evil.test@connect.squareupsandbox.com/oauth2/authorize', 'https://connect.squareupsandbox.com/oauth2/token', 'javascript:alert(1)', good + '#fragment']) {
    assert.throws(() => squareAuthorizationDestination(bad));
  }
});

test('confirmed disconnect or full revocation releases historical optional scopes for fresh consent', () => {
  const scopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ'];
  for (const status of ['disconnected', 'revoked'] as const) {
    const value = { status, grantActive: false, scopes };
    assert.equal(hasSquareGrant(value), false);
    assert.deepEqual(initialSquareScopes(value), ['MERCHANT_PROFILE_READ']);
    assert.equal(isSquareScopeLocked(value, 'ITEMS_READ'), false);
    assert.equal(isSquareScopeLocked(value, 'MERCHANT_PROFILE_READ'), true);
  }
  // An access-token-only failure does not prove the full grant is gone.
  for (const status of ['valid', 'revoked', 'reauthorization_required'] as const) {
    const value = { status, grantActive: true, scopes };
    assert.equal(hasSquareGrant(value), true);
    assert.deepEqual(initialSquareScopes(value), scopes);
    assert.equal(isSquareScopeLocked(value, 'ITEMS_READ'), true);
  }
});
