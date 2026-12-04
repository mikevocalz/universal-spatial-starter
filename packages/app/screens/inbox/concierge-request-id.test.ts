import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conciergeRequestId } from './concierge-request-id.ts';

test('web request ids use secure UUID v4 values without the native Expo runtime', () => {
  const first = conciergeRequestId();
  const second = conciergeRequestId();
  assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(second, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(first, second);
});
