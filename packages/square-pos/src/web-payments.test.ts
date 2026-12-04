import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createWebDevice } from './web-device.ts';
import { readTokenResult, SANDBOX_SDK_URL, sdkUrlFor } from './web-payments.ts';

describe('Web Payments SDK', () => {
  it('loads the Sandbox SDK for Sandbox ids and refuses production ids', () => {
    assert.equal(sdkUrlFor('sandbox-sq0idb-abc'), SANDBOX_SDK_URL);
    assert.throws(() => sdkUrlFor('sq0idp-abc'), /Sandbox/);
  });

  it('only status OK with a token is a token', () => {
    assert.deepEqual(readTokenResult({ status: 'OK', token: 'cnon:1' }), { status: 'ok', token: 'cnon:1' });
    assert.deepEqual(readTokenResult({ status: 'OK' }), { status: 'error', message: '' });
    assert.deepEqual(readTokenResult({ status: 'Invalid', errors: [{ message: 'Card number is not valid.' }, { message: 'CVV is missing.' }] }), {
      status: 'error',
      message: 'Card number is not valid. CVV is missing.',
    });
  });

  it('a browser offers the card form only; readers and Tap to Pay are native', async () => {
    const caps = await createWebDevice().capabilities();
    assert.equal(caps.reader.status === 'unsupported' && caps.reader.reason, 'not_on_web');
    assert.equal(caps.tap_to_pay.status === 'unsupported' && caps.tap_to_pay.reason, 'not_on_web');
    // node --test has no DOM.
    assert.equal(caps.web_card.status === 'unsupported' && caps.web_card.reason, 'platform_not_supported');
  });
});
