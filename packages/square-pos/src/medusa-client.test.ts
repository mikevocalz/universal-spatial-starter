import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMedusaPosClient, parseCapabilities, parseCheckout, PosClientError, type FetchLike } from './medusa-client.ts';

// Mocked: fetch is a recorder. Checks the paths and bodies of @acme/commerce/square-pos.

const checkout = {
  id: 'sqchk_1',
  cart_id: 'cart_1',
  status: 'completed',
  payments: [],
  total: { amount: 1250, currency: 'USD' },
};

function recorder(responses: { status: number; body: unknown }[]) {
  const requests: { url: string; method: string; headers: Record<string, string>; body?: string }[] = [];
  const fetch: FetchLike = async (url, init) => {
    requests.push({ url, ...init });
    const next = responses.shift() ?? { status: 500, body: {} };
    return { ok: next.status < 300, status: next.status, json: async () => next.body };
  };
  return { requests, fetch };
}

describe('Medusa Square POS client', () => {
  it('uses the contract paths and sends the staff session', async () => {
    const { requests, fetch } = recorder([
      { status: 200, body: { checkout } },
      { status: 200, body: { checkout } },
      { status: 200, body: { checkout } },
    ]);
    const client = createMedusaPosClient({ baseUrl: 'https://commerce.example.test/', headers: () => ({ authorization: 'Bearer staff' }), fetch });
    await client.createCheckout({ cart_id: 'cart_1', square_location_id: 'L1', tenders: [{ type: 'terminal', device_id: 'd' }], idempotency_key: 'attempt-key-1' });
    await client.verifyCheckout('sqchk_1', 'PAY1');
    await client.cancelCheckout('sqchk/1');
    assert.deepEqual(
      requests.map((r) => [r.method, r.url, r.body]),
      [
        ['POST', 'https://commerce.example.test/admin/square-pos/checkouts', JSON.stringify({ cart_id: 'cart_1', square_location_id: 'L1', tenders: [{ type: 'terminal', device_id: 'd' }], idempotency_key: 'attempt-key-1' })],
        ['POST', 'https://commerce.example.test/admin/square-pos/checkouts/sqchk_1/verify', JSON.stringify({ payment_id: 'PAY1' })],
        ['POST', 'https://commerce.example.test/admin/square-pos/checkouts/sqchk%2F1/cancel', '{}'],
      ],
    );
    assert.equal(requests[0]?.headers.authorization, 'Bearer staff');
  });

  it('turns an error body into its code, then Medusa type', async () => {
    const { fetch } = recorder([
      { status: 402, body: { type: 'payment_authorization_error', code: 'payment_declined', message: 'x' } },
      { status: 401, body: { type: 'unauthorized', message: 'x' } },
    ]);
    const client = createMedusaPosClient({ baseUrl: 'https://commerce.example.test', headers: {}, fetch });
    await assert.rejects(client.verifyCheckout('a'), (e: unknown) => e instanceof PosClientError && e.status === 402 && e.reason === 'payment_declined');
    await assert.rejects(client.verifyCheckout('a'), (e: unknown) => e instanceof PosClientError && e.reason === 'unauthorized');
  });

  it('a network failure is request_failed', async () => {
    const client = createMedusaPosClient({ baseUrl: 'https://commerce.example.test', headers: {}, fetch: async () => Promise.reject(new Error('offline')) });
    await assert.rejects(client.verifyCheckout('a'), (e: unknown) => e instanceof PosClientError && e.reason === 'request_failed');
  });

  it('never issues a device credential', async () => {
    const client = createMedusaPosClient({ baseUrl: 'https://commerce.example.test', headers: {}, fetch: async () => Promise.reject(new Error('no call expected')) });
    const credential = await client.issueMobileCredential('L1');
    assert.equal(credential.status === 'unsupported' && credential.reason, 'device_credential_not_issued');
  });

  it('rejects responses without the fields it branches on', () => {
    assert.throws(() => parseCheckout({ checkout: { ...checkout, status: 'done' } }), PosClientError);
    assert.throws(() => parseCheckout({ checkout: { ...checkout, total: null } }), PosClientError);
    assert.throws(() => parseCapabilities({ environment: 'production', square_location_id: 'L1', capabilities: [] }), PosClientError);
    assert.equal(parseCheckout({ checkout }).status, 'completed');
  });
});
