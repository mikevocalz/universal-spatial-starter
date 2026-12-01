import assert from 'node:assert/strict';
import { test } from 'node:test';
import { squareAuthorizationDestination } from './api.ts';

test('merchant consent only opens the exact Square Sandbox authorization endpoint', () => {
  const good = 'https://connect.squareupsandbox.com/oauth2/authorize?state=fixture';
  assert.equal(squareAuthorizationDestination(good), good);
  for (const bad of ['https://connect.squareup.com/oauth2/authorize', 'https://connect.squareupsandbox.com.evil.test/oauth2/authorize', 'https://evil.test@connect.squareupsandbox.com/oauth2/authorize', 'https://connect.squareupsandbox.com/oauth2/token', 'javascript:alert(1)', good + '#fragment']) {
    assert.throws(() => squareAuthorizationDestination(bad));
  }
});
