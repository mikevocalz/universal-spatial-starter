// The register store and client against a recorded /admin/square-pos server
// (mocked fetch): what each call sends, how a retry reuses or replaces the
// idempotency key, and which tenders the register offers.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createSquarePosClient, SquarePosRequestError } from './client.ts';
import type { SquarePosCapabilitiesResponse, SquarePosCart, SquarePosCheckout, SquareCapabilityName } from './contract.ts';
import { errorMessage, formatMoney, parseMinor } from './copy.ts';
import { createRegisterStore } from './register-store.ts';

type Call = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> | undefined; headers: Headers };
type Reply = { status?: number; body: unknown };

let calls: Call[] = [];
let routes: Record<string, (call: Call) => Reply> = {};
let keys = 0;

const usd = (amount: number) => ({ amount, currency: 'USD' });
const fakeFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const call: Call = {
    method: init?.method ?? 'GET',
    path: url.pathname,
    query: url.searchParams,
    body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    headers: new Headers(init?.headers),
  };
  calls.push(call);
  const handler = routes[`${call.method} ${call.path}`];
  if (!handler) return new Response(JSON.stringify({ code: 'not_found', message: 'no route' }), { status: 404 });
  const reply = handler(call);
  if (reply.status === 0) throw new TypeError('Failed to fetch');
  return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
};

const client = createSquarePosClient({ baseUrl: 'https://medusa.test', credentials: 'omit', headers: () => ({ authorization: 'Bearer staff' }), fetch: fakeFetch });

function caps(enabled: SquareCapabilityName[], webPayments = true): SquarePosCapabilitiesResponse {
  const names: SquareCapabilityName[] = ['payments_card', 'payments_cash', 'payments_terminal', 'payments_mobile_sdk', 'payments_gift_card', 'split_tender', 'register_sessions'];
  return {
    merchant_id: 'M1',
    square_location_id: 'L1',
    environment: 'sandbox',
    capabilities: names.map((name) => ({
      name,
      enabled: enabled.includes(name),
      required_scopes: ['PAYMENTS_WRITE'],
      missing_scopes: enabled.includes(name) ? [] : ['PAYMENTS_WRITE'],
      reason: enabled.includes(name) ? null : 'missing_scopes',
    })),
    web_payments: webPayments ? { application_id: 'sandbox-sq0idb-x', location_id: 'L1', script_url: 'https://sandbox.web.squarecdn.com/v1/square.js' } : null,
  };
}

const cart = (lines: { id: string; variant: string; quantity: number }[]): SquarePosCart => ({
  id: 'cart_1', square_location_id: 'L1', region_id: 'reg_us', currency: 'USD',
  lines: lines.map((l) => ({ id: l.id, variant_id: l.variant, product_title: 'Oak stool', variant_title: null, sku: 'OAK-1', quantity: l.quantity, unit_price: usd(4500), total: usd(4500 * l.quantity) })),
  subtotal: usd(4500), discount_total: usd(0), tax_total: usd(400), total: usd(4900), promo_codes: [], customer: null, completed_at: null,
});

const checkout = (status: SquarePosCheckout['status']): SquarePosCheckout => ({
  id: 'chk_1', cart_id: 'cart_1', medusa_order_id: status === 'completed' ? 'order_1' : null, square_location_id: 'L1',
  register_id: null, register_session_id: null, square_order_id: 'sqo_1', terminal_checkout_id: null, payments: [], status,
  total: usd(4900), tax: usd(400), discount: usd(0), refunded: usd(0), failure_code: status === 'failed' ? 'CARD_DECLINED' : null,
  created_by: 'user_1', created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
});

const closedSession = { status: 404, body: { code: 'register_closed', message: 'No open session' } };

function baseRoutes(enabled: SquareCapabilityName[]) {
  routes = {
    'GET /admin/square-pos/me': () => ({ body: { user_id: 'user_1', organization_id: 'org_1', role: 'cashier', permissions: ['sell', 'register_open_close', 'cash_movement'] } }),
    'GET /admin/square-pos/capabilities': () => ({ body: caps(enabled) }),
    'GET /admin/square-pos/devices': () => ({ body: { devices: [] } }),
    'GET /admin/square-pos/registers/register-1/current': () => closedSession,
    'GET /admin/square-pos/catalog': (call) => ({
      body: {
        square_location_id: 'L1', stock_location_id: 'sloc_1', region_id: 'reg_us', currency: 'USD', count: 2, limit: 60, offset: 0,
        variants: ['0001', '0002'].filter((code) => !call.query.get('q') || call.query.get('q') === code || call.query.get('q') === '00').map((code) => ({
          variant_id: `var_${code}`, product_id: 'prod_1', product_title: 'Oak stool', variant_title: code, sku: `SKU-${code}`, barcode: code,
          thumbnail: null, category_ids: [], price: usd(4500), available_quantity: 3, square_variation_id: null,
        })),
      },
    }),
    'POST /admin/square-pos/carts': () => ({ body: { cart: cart([]) } }),
    'POST /admin/square-pos/carts/cart_1/lines': (call) => ({ body: { cart: cart([{ id: 'line_1', variant: String(call.body?.variant_id), quantity: 1 }]) } }),
  };
}

function newStore() {
  return createRegisterStore({ client, newKey: () => `key_${String(++keys).padStart(8, '0')}` });
}

beforeEach(() => {
  calls = [];
  keys = 0;
});

describe('square-pos client', () => {
  it('sends the bearer header and reads the server error code', async () => {
    routes = { 'GET /admin/square-pos/me': () => ({ status: 403, body: { type: 'not_allowed', code: 'forbidden', message: 'No POS role' } }) };
    await assert.rejects(client.me('L1'), (error: unknown) => error instanceof SquarePosRequestError && error.code === 'forbidden' && error.status === 403);
    assert.equal(calls[0]?.headers.get('authorization'), 'Bearer staff');
    assert.equal(calls[0]?.query.get('square_location_id'), 'L1');
  });

  it('reads a code sent as Medusa\'s `type` and falls back to the status', async () => {
    routes = {
      'GET /admin/square-pos/me': () => ({ status: 409, body: { type: 'register_closed', message: 'Closed' } }),
      'GET /admin/square-pos/staff': () => ({ status: 401, body: { type: 'unauthorized', message: 'Unauthorized' } }),
    };
    await assert.rejects(client.me('L1'), (error: unknown) => error instanceof SquarePosRequestError && error.code === 'register_closed');
    await assert.rejects(client.staff('L1'), (error: unknown) => error instanceof SquarePosRequestError && error.code === 'unauthorized');
  });

  it('turns a dropped connection into a network error', async () => {
    routes = { 'GET /admin/square-pos/me': () => ({ status: 0, body: null }) };
    await assert.rejects(client.me('L1'), (error: unknown) => error instanceof SquarePosRequestError && error.code === 'network');
  });
});

describe('register store', () => {
  it('loads role and capabilities, treats a closed register as no session, and searches the catalog', async () => {
    baseRoutes(['payments_card', 'payments_cash', 'register_sessions']);
    const store = newStore();
    await store.getState().selectLocation('L1');
    const state = store.getState();
    assert.equal(state.status, 'ready');
    assert.equal(state.session, null);
    assert.equal(state.variants.length, 2);
    const options = state.tenderOptions('web');
    assert.deepEqual(options.find((o) => o.type === 'card'), { type: 'card', enabled: true, block: null, missingScopes: [] });
    assert.equal(options.find((o) => o.type === 'cash')?.block, 'register_closed');
    assert.equal(options.find((o) => o.type === 'terminal')?.block, 'missing_scopes');
    assert.equal(store.getState().tenderOptions('native').find((o) => o.type === 'card')?.block, 'not_on_this_device');
  });

  it('adds the one variant a scanned barcode matches and reports a miss otherwise', async () => {
    baseRoutes(['payments_card']);
    const store = newStore();
    await store.getState().selectLocation('L1');
    assert.equal(await store.getState().scan('0002'), true);
    assert.equal(store.getState().cart?.lines[0]?.variant_id, 'var_0002');
    assert.equal(await store.getState().scan('9999'), false);
    assert.equal(store.getState().scanMiss, '9999');
  });

  it('drops a barcode lookup after the worker changes locations', async () => {
    baseRoutes(['payments_card']);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const store = createRegisterStore({
      newKey: () => 'test-scan-key',
      client: {
        ...client,
        async catalog(input) {
          if (input.code) await pending;
          return client.catalog(input);
        },
      },
    });
    await store.getState().selectLocation('L1');
    const scan = store.getState().scan('0002');
    await store.getState().selectLocation('L2');
    release();
    assert.equal(await scan, false);
    assert.equal(store.getState().cart, null);
    assert.equal(store.getState().scanMiss, null);
    assert.equal(calls.some(call => call.method === 'POST'), false);
  });

  it('reuses the idempotency key after an outage and replaces it after a decline', async () => {
    baseRoutes(['payments_card']);
    const store = newStore();
    await store.getState().selectLocation('L1');
    await store.getState().add('var_0001');

    let answer: Reply = { status: 503, body: { code: 'square_unavailable', message: 'Square timed out' } };
    routes['POST /admin/square-pos/checkouts'] = () => answer;
    await store.getState().pay([{ type: 'card', source_id: 'cnon:1' }]);
    assert.equal(store.getState().sale, 'failed');
    assert.equal(store.getState().saleError?.code, 'square_unavailable');
    const first = calls.filter((c) => c.path === '/admin/square-pos/checkouts').map((c) => c.body?.idempotency_key);

    answer = { status: 402, body: { code: 'payment_declined', message: 'Declined' } };
    await store.getState().pay([{ type: 'card', source_id: 'cnon:2' }]);
    answer = { body: { checkout: checkout('completed') } };
    await store.getState().pay([{ type: 'card', source_id: 'cnon:3' }]);

    const sent = calls.filter((c) => c.path === '/admin/square-pos/checkouts').map((c) => c.body?.idempotency_key);
    assert.equal(sent[0], first[0]);
    assert.equal(sent[1], sent[0], 'a retry after an outage keeps the key');
    assert.notEqual(sent[2], sent[1], 'a new attempt after a decline gets a new key');
    assert.equal(store.getState().sale, 'paid');
    assert.equal(store.getState().checkout?.medusa_order_id, 'order_1');
  });

  it('returns to the same cart after a decline, and leaving the location forgets it', async () => {
    baseRoutes(['payments_card']);
    routes['POST /admin/square-pos/checkouts'] = () => ({ status: 402, body: { type: 'payment_authorization_error', code: 'payment_declined', message: 'Declined' } });
    const store = newStore();
    await store.getState().selectLocation('L1');
    await store.getState().add('var_0001');
    await store.getState().pay([{ type: 'card', source_id: 'cnon:1' }]);
    assert.equal(store.getState().sale, 'failed');
    store.getState().backToCart();
    assert.equal(store.getState().sale, 'idle');
    assert.equal(store.getState().saleError, null);
    assert.equal(store.getState().cart?.lines.length, 1);
    store.getState().leaveLocation();
    assert.equal(store.getState().locationId, null);
    assert.equal(store.getState().cart, null);
  });

  it('takes over a cart built elsewhere for the same location only', async () => {
    baseRoutes(['payments_card']);
    routes['GET /admin/square-pos/carts/cart_1'] = () => ({ body: { cart: cart([{ id: 'line_9', variant: 'var_ticket', quantity: 2 }]) } });
    routes['GET /admin/square-pos/carts/cart_2'] = () => ({ body: { cart: { ...cart([]), id: 'cart_2', square_location_id: 'L2' } } });
    const store = newStore();
    await store.getState().selectLocation('L1');
    assert.equal(await store.getState().resumeCart('cart_2'), false);
    assert.equal(store.getState().cartError?.code, 'conflict');
    assert.equal(await store.getState().resumeCart('cart_1'), true);
    assert.equal(store.getState().cart?.lines[0]?.variant_id, 'var_ticket');
  });

  it('treats awaiting_payment as unpaid until verify says completed', async () => {
    baseRoutes(['payments_terminal']);
    routes['GET /admin/square-pos/devices'] = () => ({ body: { devices: [{ id: 'dev_1', name: 'Front desk', status: 'PAIRED', product_type: 'TERMINAL_API' }] } });
    routes['POST /admin/square-pos/checkouts'] = () => ({ body: { checkout: checkout('awaiting_payment') } });
    routes['POST /admin/square-pos/checkouts/chk_1/verify'] = () => ({ body: { checkout: checkout('completed') } });
    const store = newStore();
    await store.getState().selectLocation('L1');
    assert.equal(store.getState().tenderOptions('web').find((o) => o.type === 'terminal')?.enabled, true);
    await store.getState().add('var_0001');
    await store.getState().pay([{ type: 'terminal', device_id: 'dev_1' }]);
    assert.equal(store.getState().sale, 'awaiting_payment');
    await store.getState().verify();
    assert.equal(store.getState().sale, 'paid');
  });

  it('sends the register id with a cash tender once the register is open', async () => {
    baseRoutes(['payments_cash', 'register_sessions']);
    const session = {
      id: 'ses_1', square_location_id: 'L1', register_id: 'register-1', status: 'open', opened_by: 'user_1', opened_at: '2026-12-03T09:00:00Z',
      opening_float: usd(10000), cash_sales: usd(0), cash_refunds: usd(0), paid_in: usd(0), paid_out: usd(0), expected_cash: usd(10000),
      counted_cash: null, variance: null, closed_by: null, closed_at: null, note: null,
    };
    routes['POST /admin/square-pos/registers/register-1/open'] = () => ({ body: { session } });
    routes['POST /admin/square-pos/checkouts'] = () => ({ body: { checkout: checkout('completed') } });
    const store = newStore();
    await store.getState().selectLocation('L1');
    assert.equal(await store.getState().openRegister(10000), true);
    assert.equal(store.getState().tenderOptions('web').find((o) => o.type === 'cash')?.enabled, true);
    await store.getState().add('var_0001');
    await store.getState().pay([{ type: 'cash', amount_tendered_minor: 5000 }]);
    const sent = calls.find((c) => c.path === '/admin/square-pos/checkouts');
    assert.equal(sent?.body?.register_id, 'register-1');
  });
});

describe('register copy', () => {
  it('parses typed amounts in minor units and rejects anything else', () => {
    assert.equal(parseMinor('20', 'USD'), 2000);
    assert.equal(parseMinor('20.5', 'USD'), 2050);
    assert.equal(parseMinor('1,020.05', 'USD'), 102005);
    assert.equal(parseMinor('500', 'JPY'), 500);
    assert.equal(parseMinor('5.5', 'JPY'), null);
    assert.equal(parseMinor('-1', 'USD'), null);
    assert.equal(parseMinor('1.234', 'USD'), null);
  });

  it('formats money with the currency digits and says nothing was charged on an outage', () => {
    assert.match(formatMoney({ amount: 4900, currency: 'USD' }, 'en-US'), /\$49\.00/);
    assert.match(errorMessage('square_unavailable'), /Nothing was charged/);
  });
});
