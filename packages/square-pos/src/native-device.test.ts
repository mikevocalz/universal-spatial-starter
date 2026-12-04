import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createNativeDevice, readNativeCapabilities, readNativeOutcome } from './native-device.ts';

describe('native device', () => {
  it('reports every method unsupported when the module is not in the build', async () => {
    const device = createNativeDevice('ios', null);
    const caps = await device.capabilities();
    assert.equal(caps.reader.status === 'unsupported' && caps.reader.reason, 'native_module_missing');
    assert.equal(caps.tap_to_pay.status === 'unsupported' && caps.tap_to_pay.reason, 'native_module_missing');
    assert.deepEqual(await device.collectCard({ amount: { amount: 1, currency: 'USD' }, paymentAttemptId: 'a', referenceId: 'a', orderId: 'o', method: 'reader' }), {
      kind: 'failed',
      code: 'native_module_missing',
      message: '',
    });
  });

  it('only a module that says available is available', () => {
    const caps = readNativeCapabilities({ sdkInitialized: true, authorized: true, readerStatus: 'available', tapToPayStatus: 'unsupported', tapToPayReason: 'entitlement_missing' });
    assert.deepEqual(caps.reader, { status: 'available' });
    assert.equal(caps.tap_to_pay.status === 'unsupported' && caps.tap_to_pay.reason, 'entitlement_missing');
    assert.equal(caps.web_card.status, 'unsupported');
    const odd = readNativeCapabilities({ sdkInitialized: false, authorized: false, readerStatus: 'maybe', tapToPayStatus: 'unsupported' });
    assert.equal(odd.reader.status, 'unsupported');
  });

  it('a completed outcome without a payment id is a failure', () => {
    assert.deepEqual(readNativeOutcome({ kind: 'completed', paymentId: 'PAY1' }), { kind: 'completed', paymentId: 'PAY1' });
    assert.deepEqual(readNativeOutcome({ kind: 'completed' }), { kind: 'failed', code: 'missing_payment_id', message: '' });
    assert.deepEqual(readNativeOutcome({ kind: 'offline', localId: 'l1' }), { kind: 'offline', localId: 'l1' });
    assert.deepEqual(readNativeOutcome({ kind: 'failed', code: 'TIMEOUT', message: 'm' }), { kind: 'failed', code: 'TIMEOUT', message: 'm' });
  });

  it('passes the attempt key, the checkout id and the Square order id to the SDK', async () => {
    const seen: unknown[] = [];
    const device = createNativeDevice('android', {
      getCapabilities: async () => ({ sdkInitialized: true, authorized: true, readerStatus: 'available', tapToPayStatus: 'available' }),
      authorize: async () => undefined,
      deauthorize: async () => undefined,
      startPayment: async (request) => {
        seen.push(request);
        return { kind: 'completed', paymentId: 'PAY1' };
      },
      presentReaderSettings: async () => undefined,
      linkAppleAccount: async () => undefined,
    });
    await device.collectCard({ amount: { amount: 500, currency: 'CAD' }, paymentAttemptId: 'attempt-key-1', referenceId: 'sqchk_9', orderId: 'ORDER9', method: 'tap_to_pay' });
    assert.deepEqual(seen, [{ amount: 500, currency: 'CAD', paymentAttemptId: 'attempt-key-1', referenceId: 'sqchk_9', orderId: 'ORDER9', note: undefined, method: 'tap_to_pay' }]);
  });
});
