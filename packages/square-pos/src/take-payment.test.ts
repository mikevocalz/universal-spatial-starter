import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SquareCapability, SquareCapabilityName, SquarePosCapabilitiesResponse, SquarePosCheckout, SquarePosCheckoutCreateRequest } from '@acme/commerce/square-pos';

import { createSquarePos, resultFromCheckout } from './take-payment.ts';
import type { Capability, CardForm, DeviceOutcome, DeviceSide, MobileCredential, PosClient } from './types.ts';

// Mocked: the Medusa routes and the device are test doubles. These tests pin
// the contract: `paid` only from a checkout the server settled.

const AVAILABLE: Capability = { status: 'available' };
const money = (amount: number) => ({ amount, currency: 'USD' });

function checkout(over: Partial<SquarePosCheckout> = {}): SquarePosCheckout {
  return {
    id: 'sqchk_1',
    cart_id: 'cart_1',
    medusa_order_id: null,
    square_location_id: 'L1',
    register_id: null,
    register_session_id: null,
    square_order_id: 'ORDER1',
    terminal_checkout_id: null,
    payments: [],
    status: 'awaiting_payment',
    total: money(1250),
    tax: money(0),
    discount: money(0),
    refunded: money(0),
    failure_code: null,
    created_by: 'user_1',
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
    ...over,
  };
}
const paid = (over: Partial<SquarePosCheckout> = {}) => checkout({ status: 'completed', medusa_order_id: 'order_1', ...over });

const capability = (name: SquareCapabilityName, enabled = true, reason: string | null = null): SquareCapability => ({ name, enabled, required_scopes: [], missing_scopes: [], reason });

class FakeClient implements PosClient {
  calls: string[] = [];
  requests: SquarePosCheckoutCreateRequest[] = [];
  caps: SquarePosCapabilitiesResponse = {
    merchant_id: 'M1',
    square_location_id: 'L1',
    environment: 'sandbox',
    capabilities: [capability('payments_terminal'), capability('payments_card'), capability('payments_mobile_sdk')],
    web_payments: { application_id: 'sandbox-sq0idb-app', location_id: 'L1', script_url: 'https://sandbox.web.squarecdn.com/v1/square.js' },
  };
  created = checkout();
  verifies: SquarePosCheckout[] = [];
  canceled = checkout({ status: 'canceled', failure_code: 'terminal_canceled' });
  credential: MobileCredential = { status: 'issued', accessToken: 'token-not-real', locationId: 'L1', expiresAt: '1970-01-02T00:00:00.000Z' };
  async capabilities() {
    this.calls.push('capabilities');
    return this.caps;
  }
  async createCheckout(request: SquarePosCheckoutCreateRequest) {
    this.calls.push(`create:${request.tenders.map((t) => t.type).join('+')}`);
    this.requests.push(request);
    return this.created;
  }
  async verifyCheckout(_id: string, paymentId?: string) {
    this.calls.push(`verify:${paymentId ?? '-'}`);
    return this.verifies.shift() ?? this.created;
  }
  async cancelCheckout() {
    this.calls.push('cancel');
    return this.canceled;
  }
  async issueMobileCredential() {
    this.calls.push('credential');
    return this.credential;
  }
}

class FakeDevice implements DeviceSide {
  platform = 'ios' as const;
  calls: string[] = [];
  caps = { reader: AVAILABLE, tap_to_pay: AVAILABLE, web_card: AVAILABLE };
  outcome: DeviceOutcome = { kind: 'completed', paymentId: 'PAY1' };
  async capabilities() {
    return this.caps;
  }
  async authorize() {
    this.calls.push('authorize');
  }
  async deauthorize() {
    this.calls.push('deauthorize');
  }
  async collectCard(input: { amount: { amount: number }; paymentAttemptId: string; referenceId: string; orderId: string; method: string }) {
    this.calls.push(`collect:${input.method}:${input.amount.amount}:${input.paymentAttemptId}:${input.referenceId}:${input.orderId}`);
    return this.outcome;
  }
}

function setup() {
  const client = new FakeClient();
  const device = new FakeDevice();
  let clock = 0;
  const timers: { at: number; run: () => void; canceled: boolean }[] = [];
  const pos = createSquarePos({
    schedule: (ms, run) => {
      const timer = { at: clock + ms, run, canceled: false };
      timers.push(timer);
      return () => {
        timer.canceled = true;
      };
    },
    client,
    device,
    pollIntervalMs: 1000,
    terminalWaitMs: 5000,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
  });
  const advance = (ms: number) => {
    clock += ms;
    for (const t of timers) if (!t.canceled && t.at <= clock) {
      t.canceled = true;
      t.run();
    }
  };
  return { client, device, pos, advance };
}

const base = { cartId: 'cart_1', squareLocationId: 'L1', idempotencyKey: 'attempt-key-1' };

describe('takePayment: Square Terminal', () => {
  it('sends a terminal tender and returns paid only once verify settles the checkout', async () => {
    const { client, pos } = setup();
    client.verifies = [checkout({ terminal_checkout_id: 'TC1' }), paid()];
    const result = await pos.takePayment({ ...base, method: 'terminal', deviceId: 'device:1' });
    assert.equal(result.status, 'paid');
    assert.deepEqual(client.calls, ['capabilities', 'create:terminal', 'verify:-', 'verify:-']);
    assert.deepEqual(client.requests[0], { cart_id: 'cart_1', square_location_id: 'L1', tenders: [{ type: 'terminal', device_id: 'device:1' }], idempotency_key: 'attempt-key-1' });
  });

  it('a checkout still awaiting payment when the wait ends is pending, never paid', async () => {
    const { client, pos } = setup();
    const result = await pos.takePayment({ ...base, method: 'terminal', deviceId: 'device:1' });
    assert.equal(result.status, 'pending');
    assert.equal(client.calls.filter((c) => c.startsWith('verify')).length, 5);
  });

  it('reports a Terminal cancel with its reason', async () => {
    const { client, pos } = setup();
    client.verifies = [checkout({ status: 'canceled', failure_code: 'terminal_canceled' })];
    const result = await pos.takePayment({ ...base, method: 'terminal', deviceId: 'device:1' });
    assert.equal(result.status, 'canceled');
    assert.match(result.status === 'canceled' ? result.message : '', /canceled on the Square Terminal/);
  });

  it('asks the server to cancel when the caller stops waiting', async () => {
    const { client, pos } = setup();
    const controller = new AbortController();
    controller.abort();
    const result = await pos.takePayment({ ...base, method: 'terminal', deviceId: 'device:1', signal: controller.signal });
    assert.equal(result.status, 'canceled');
    assert.deepEqual(client.calls, ['capabilities', 'create:terminal', 'cancel']);
  });

  it('needs a device id', async () => {
    const { client, pos } = setup();
    const result = await pos.takePayment({ ...base, method: 'terminal' });
    assert.equal(result.status === 'error' && result.reason, 'device_required');
    assert.deepEqual(client.calls, ['capabilities']);
  });
});

describe('takePayment: capability gate', () => {
  it('returns unsupported with the device reason and opens no checkout', async () => {
    const { client, device, pos } = setup();
    device.caps = { ...device.caps, tap_to_pay: { status: 'unsupported', reason: 'entitlement_missing', message: 'x' } };
    const result = await pos.takePayment({ ...base, method: 'tap_to_pay' });
    assert.deepEqual(result, { status: 'unsupported', method: 'tap_to_pay', reason: 'entitlement_missing', message: 'x' });
    assert.deepEqual(client.calls, ['capabilities']);
    assert.deepEqual(device.calls, []);
  });

  it('the server blocks a method even when the device could take it', async () => {
    const { client, pos } = setup();
    client.caps = { ...client.caps, capabilities: [capability('payments_mobile_sdk', false, 'missing_scopes')] };
    const result = await pos.takePayment({ ...base, method: 'reader' });
    assert.equal(result.status === 'unsupported' && result.reason, 'missing_scopes');
    const terminal = await pos.takePayment({ ...base, method: 'terminal', deviceId: 'd' });
    assert.equal(terminal.status === 'unsupported' && terminal.reason, 'not_configured');
  });

  it('card payments need the Web Payments settings from the server', async () => {
    const { client, pos } = setup();
    client.caps = { ...client.caps, web_payments: null };
    const report = await pos.capabilities('L1');
    assert.equal(report.methods.web_card.status === 'unsupported' && report.methods.web_card.reason, 'not_configured');
  });
});

describe('takePayment: Mobile Payments SDK', () => {
  // Mobile tests start with the register open, as the register screen does.
  async function opened() {
    const s = setup();
    assert.deepEqual(await s.pos.openRegister('L1'), { status: 'signed_in', squareLocationId: 'L1', expiresAt: '1970-01-02T00:00:00.000Z' });
    s.device.calls = [];
    s.client.calls = [];
    return s;
  }

  it('signs in when the register opens, collects against the Square order, and returns what verify settled', async () => {
    const { client, device, pos } = await opened();
    client.verifies = [paid()];
    const result = await pos.takePayment({ ...base, method: 'reader' });
    assert.equal(result.status, 'paid');
    assert.deepEqual(device.calls, ['collect:reader:1250:attempt-key-1:sqchk_1:ORDER1']);
    assert.deepEqual(client.calls, ['capabilities', 'create:mobile_payments_sdk', 'verify:PAY1']);
  });

  it('opening the register signs out any earlier sign-in before signing in with the new credential', async () => {
    const { client, device, pos } = setup();
    await pos.openRegister('L1');
    assert.deepEqual(device.calls, ['deauthorize', 'authorize']);
    assert.deepEqual(client.calls, ['credential']);
  });

  it('closing the register or signing out signs the SDK out, and later payments are refused before a checkout', async () => {
    for (const end of ['closeRegister', 'signOut'] as const) {
      const { client, device, pos } = await opened();
      await pos[end]();
      assert.deepEqual(device.calls, ['deauthorize']);
      const result = await pos.takePayment({ ...base, method: 'reader' });
      assert.equal(result.status === 'unsupported' && result.reason, 'register_closed');
      assert.equal(client.calls.some((c) => c.startsWith('create')), false);
    }
  });

  it('the SDK is signed out when the credential expires', async () => {
    const { device, pos, advance } = await opened();
    advance(86_400_000);
    assert.deepEqual(device.calls, ['deauthorize']);
    const result = await pos.takePayment({ ...base, method: 'tap_to_pay' });
    assert.equal(result.status === 'unsupported' && result.reason, 'register_closed');
  });

  it('a register opened at another location does not sign in payments here', async () => {
    const { client, pos } = await opened();
    const result = await pos.takePayment({ ...base, squareLocationId: 'L2', method: 'reader' });
    assert.equal(result.status === 'unsupported' && result.reason, 'register_closed');
    assert.equal(client.calls.some((c) => c.startsWith('create')), false);
  });

  it('a device success the server rejects is declined, not paid', async () => {
    const { client, pos } = await opened();
    client.verifies = [checkout({ status: 'failed', failure_code: 'amount_mismatch' })];
    const result = await pos.takePayment({ ...base, method: 'tap_to_pay' });
    assert.equal(result.status === 'declined' && result.reason, 'amount_mismatch');
  });

  it('no credential from the server: the SDK stays signed out, and payments are refused before a checkout', async () => {
    const { client, device, pos } = setup();
    client.credential = { status: 'unsupported', reason: 'forbidden', message: 'm' };
    assert.deepEqual(await pos.openRegister('L1'), client.credential);
    assert.deepEqual(device.calls, ['deauthorize']);
    const result = await pos.takePayment({ ...base, method: 'reader' });
    assert.equal(result.status, 'unsupported');
    assert.equal(client.calls.some((c) => c.startsWith('create')), false);
  });

  it('cancel and failure on the device cancel the checkout on the server', async () => {
    const { client, device, pos } = await opened();
    device.outcome = { kind: 'canceled' };
    assert.equal((await pos.takePayment({ ...base, method: 'reader' })).status, 'canceled');
    device.outcome = { kind: 'failed', code: 'TIMEOUT', message: 'Timed out' };
    const failed = await pos.takePayment({ ...base, method: 'reader' });
    assert.equal(failed.status === 'declined' && failed.message, 'Timed out');
    assert.equal(client.calls.filter((c) => c === 'cancel').length, 2);
  });

  it('an offline payment stays pending until it uploads', async () => {
    const { device, pos } = await opened();
    device.outcome = { kind: 'offline', localId: 'local-1' };
    const result = await pos.takePayment({ ...base, method: 'reader' });
    assert.equal(result.status === 'pending' && result.reason, 'offline_payment_not_uploaded');
  });
});

describe('takePayment: Web Payments SDK card form', () => {
  const form = (token: Awaited<ReturnType<CardForm['tokenize']>>): CardForm => ({ tokenize: async () => token, destroy: async () => undefined });

  it('tokenizes, then sends a card tender the server charges and verifies', async () => {
    const { client, pos } = setup();
    client.created = paid();
    const result = await pos.takePayment({ ...base, method: 'web_card', cardForm: form({ status: 'ok', token: 'cnon:card-nonce-ok' }) });
    assert.equal(result.status, 'paid');
    assert.deepEqual(client.requests[0]?.tenders, [{ type: 'card', source_id: 'cnon:card-nonce-ok' }]);
  });

  it('a card that does not tokenize opens no checkout', async () => {
    const { client, pos } = setup();
    const result = await pos.takePayment({ ...base, method: 'web_card', cardForm: form({ status: 'error', message: 'Card number is not valid.' }) });
    assert.deepEqual(result, { status: 'declined', method: 'web_card', checkout: null, reason: 'tokenize_failed', message: 'Card number is not valid.' });
    assert.deepEqual(client.calls, ['capabilities']);
  });

  it('a decline from the server is declined', async () => {
    const { client, pos } = setup();
    client.createCheckout = async () => {
      throw Object.assign(new Error('x'), { reason: 'payment_declined' });
    };
    const result = await pos.takePayment({ ...base, method: 'web_card', cardForm: form({ status: 'ok', token: 'cnon:card-nonce-declined' }) });
    assert.equal(result.status === 'declined' && result.reason, 'payment_declined');
  });
});

describe('the result mapping', () => {
  it('only settled checkouts are paid', () => {
    assert.equal(resultFromCheckout(checkout({ status: 'paid' }), 'terminal').status, 'paid');
    assert.equal(resultFromCheckout(checkout({ status: 'completed' }), 'terminal').status, 'paid');
    assert.equal(resultFromCheckout(checkout({ status: 'awaiting_payment' }), 'terminal').status, 'pending');
    assert.equal(resultFromCheckout(checkout({ status: 'failed' }), 'terminal').status, 'declined');
  });
});
