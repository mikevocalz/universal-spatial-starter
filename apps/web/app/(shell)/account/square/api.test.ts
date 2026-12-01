import assert from 'node:assert/strict';
import { test } from 'node:test';
import { squareAuthorizationDestination, isSquareScopeLocked } from './api.ts';

test('merchant consent only opens the exact Square Sandbox authorization endpoint', () => {
  const good = 'https://connect.squareupsandbox.com/oauth2/authorize?state=fixture';
  assert.equal(squareAuthorizationDestination(good), good);
  for (const bad of ['https://connect.squareup.com/oauth2/authorize', 'https://connect.squareupsandbox.com.evil.test/oauth2/authorize', 'https://evil.test@connect.squareupsandbox.com/oauth2/authorize', 'https://connect.squareupsandbox.com/oauth2/token', 'javascript:alert(1)', good + '#fragment']) {
    assert.throws(() => squareAuthorizationDestination(bad));
  }
});

test('previous optional scopes are editable only after full grant removal', () => {
  const scopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ'];
  assert.equal(isSquareScopeLocked({ status: 'valid', hasGrant: true, scopes }, 'ITEMS_READ'), true);
  assert.equal(isSquareScopeLocked({ status: 'revoked', hasGrant: true, scopes }, 'ITEMS_READ'), true);
  for (const status of ['disconnected', 'revoked'] as const) {
    assert.equal(isSquareScopeLocked({ status, hasGrant: false, scopes }, 'ITEMS_READ'), false);
    assert.equal(isSquareScopeLocked({ status, hasGrant: false, scopes }, 'MERCHANT_PROFILE_READ'), true);
  }
});
