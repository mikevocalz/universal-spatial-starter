// The client and the two stores against a recorded Store API: what each call
// sends, what the device keeps, and how refusals land. The same code runs
// against a real Medusa and Payload in
// apps/medusa/integration-tests/http/storefront.spec.ts.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { StateStorage } from 'zustand/middleware';
import { createBagStore } from './bag-store.ts';
import { createCheckoutStore, needsShipping } from './checkout-store.ts';
import { createCommerceClient } from './client.ts';
import { cartCredits } from './credit.ts';

type Call = { method: string; path: string; query: URLSearchParams; headers: Headers; body: Record<string, unknown> | undefined };

const REGION = { id: 'reg_us', currency_code: 'usd', countries: [{ iso_2: 'us' }] };
const line = (id: string, quantity: number) => ({ id, variant_id: `variant_${id}`, quantity, unit_price: 1250 });
const cartWith = (items: ReturnType<typeof line>[], extra: Record<string, unknown> = {}) => ({ id: 'cart_1', region_id: REGION.id, items, promotions: [], total: 0, ...extra });

let calls: Call[] = [];
let reply: (call: Call) => unknown;
const realFetch = globalThis.fetch;

beforeEach(() => {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const call: Call = {
      method: init?.method ?? 'GET',
      path: url.pathname,
      query: url.searchParams,
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    };
    calls.push(call);
    if (call.path === '/store/regions') return Response.json({ regions: [REGION] });
    const body = reply(call);
    if (body instanceof Response) return body;
    return Response.json(body);
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

function memoryStorage(): StateStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const client = (token: string | null = null) => createCommerceClient({ baseUrl: 'https://commerce.test/', publishableKey: 'pk_web', customerToken: async () => token });

/** Every key in a JSON body, at any depth. */
function keys(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => keys(v, out));
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      keys(v, out);
    }
  return out;
}
const MONEY_KEYS = ['price', 'amount', 'unit_price', 'total', 'subtotal', 'discount_total', 'tax_total', 'calculated_price'];

describe('createCommerceClient', () => {
  it('reads kitchen status through the completed cart, using account auth only when present', async () => {
    const kitchen = { status: 'ready', status_text: 'Ready for pickup', fulfillment_mode: 'pickup', received_at: '2026-12-04T17:00:00.000Z', promised_at: null, ready_at: null, handed_off_at: null, rejected_items: [] };
    reply = () => ({ kitchen });
    assert.deepEqual(await client().cart.kitchenStatus('cart_1'), kitchen);
    assert.equal(calls.at(-1)?.path, '/store/carts/cart_1/kitchen-status');
    assert.equal(calls.at(-1)?.method, 'GET');
    assert.equal(calls.at(-1)?.headers.get('authorization'), null);
    assert.deepEqual(await client('customer-test').cart.kitchenStatus('cart_1'), kitchen);
    assert.equal(calls.at(-1)?.headers.get('authorization'), 'Bearer customer-test');
    reply = () => new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
    await assert.rejects(client().cart.kitchenStatus('cart_1'), { kind: 'not-found' });
  });

  it('prices the published menu in the active region and adds choices to the same cart across guest and account routes', async () => {
    const context = { location_id: 'uptown', fulfillment_mode: 'pickup' } as const;
    const selection = { variant_id: 'variant_soup', quantity: 2, modifiers: ['rye'] };
    const menu = { location: { id: 'uptown', fulfillment_modes: ['pickup'], accepting_orders: true }, currency_code: 'usd', items: [{ product_id: 'prod_soup' }] };
    for (const token of [null, 'customer-token']) {
      calls.length = 0;
      let cart: ReturnType<typeof cartWith> & { metadata?: unknown } = cartWith([], { currency_code: 'usd' });
      reply = (request) => {
        if (request.path === '/store/restaurant/locations') return { locations: [menu.location] };
        if (request.path === '/store/restaurant/menu') return menu;
        if (request.path === '/store/products') return { products: [{ id: 'prod_soup' }] };
        if (request.path === '/store/carts/cart_1/restaurant') {
          cart = { ...cart, metadata: { restaurant: request.body } };
          return { restaurant: request.body };
        }
        if (request.path === '/store/carts/cart_1/menu-items') {
          cart = { ...cart, items: [line('soup', 2)], total: 8 };
        }
        return { cart };
      };
      const api = client(token);
      assert.equal((await api.restaurant.locations())[0]?.id, 'uptown');
      assert.equal((await api.restaurant.menu('uptown')).products[0]?.id, 'prod_soup');
      const menuRequest = calls.find((request) => request.path === '/store/restaurant/menu');
      assert.equal(menuRequest?.query.get('currency_code'), 'usd');
      assert.equal(menuRequest?.query.get('location_id'), 'uptown');
      assert.match(calls.find((request) => request.path === '/store/products')?.query.toString() ?? '', /prod_soup/);
      const bag = createBagStore({ storage: memoryStorage(), client: async () => api });
      assert.equal(await bag.getState().addMenuItem(context, selection), true);
      assert.equal(bag.getState().cartId, 'cart_1');
      assert.equal(bag.getState().count, 2);
      assert.equal(bag.getState().cart?.total, 8);
      const mutations = calls.filter(({ method }) => method === 'POST');
      assert.deepEqual(mutations.map(({ path, body }) => [path, body]), [
        ['/store/carts', { region_id: 'reg_us' }],
        ['/store/carts/cart_1/restaurant', context],
        ['/store/carts/cart_1/menu-items', selection],
      ]);
      mutations.forEach(({ headers }) => assert.equal(headers.get('authorization'), token ? `Bearer ${token}` : null));
      assert.equal([...keys(mutations.map(({ body }) => body))].some((key) => MONEY_KEYS.includes(key)), false);
    }
  });

  it('sends catalog search, sort and category before paging', async () => {
    reply = (request) => request.path === '/store/product-categories'
      ? { product_categories: [{ id: 'pcat_living', name: 'Living' }] }
      : { products: [{ id: 'prod_1', handle: 'arc-sofa' }, { id: 'prod_2', handle: 'arc-chair' }], count: 15 };
    const api = client();
    assert.deepEqual(await api.products.categories(), [{ id: 'pcat_living', name: 'Living' }]);
    assert.equal((await api.products.list({ query: '  Arc  ', categoryId: 'pcat_living', order: 'name-desc', offset: 12 })).nextOffset, 14);
    const read = calls.find((c) => c.path === '/store/products')!;
    assert.equal(read.query.get('q'), 'Arc');
    assert.ok(read.query.toString().includes('pcat_living'));
    assert.equal(read.query.get('order'), '-title');
    assert.equal(read.query.get('offset'), '12');
    assert.equal(read.query.get('region_id'), 'reg_us');
    assert.equal(read.headers.get('x-publishable-api-key'), 'pk_web');
    reply = () => ({ products: [], count: 15 });
    assert.equal((await api.products.list({ offset: 15 })).nextOffset, null);
  });

  it('keeps server search ranking and loads only live cards at the active region price', async () => {
    reply = request => request.path === '/store/catalog-search'
      ? { ids: ['prod_2', 'prod_1', 'prod_gone'], nextOffset: 24, mode: 'meilisearch' }
      : { products: [{ id: 'prod_1', title: 'One' }, { id: 'prod_2', title: 'Two' }] };
    const api = client();
    const result = await api.products.search({ query: '  chair  ', categoryId: 'pcat_living', offset: 12 });
    assert.deepEqual(result.products.map(p => p.id), ['prod_2', 'prod_1']);
    assert.equal(result.mode, 'meilisearch');
    assert.equal(result.nextOffset, 24);
    assert.deepEqual(calls[0]?.body, { q: 'chair', offset: 12, sort: 'relevance', categoryId: 'pcat_living' });
    assert.equal(calls[0]?.method, 'POST');
    assert.equal(calls[0]?.headers.get('x-publishable-api-key'), 'pk_web');
    const read = calls.find(request => request.path === '/store/products');
    assert.match(read?.query.toString() ?? '', /prod_2/);
    assert.equal(read?.query.get('region_id'), 'reg_us');
    assert.match(read?.query.get('fields') ?? '', /calculated_price/);
    calls.length = 0;
    reply = () => new Response(JSON.stringify({ message: 'Temporarily unavailable' }), { status: 503 });
    await assert.rejects(api.products.search({ query: 'chair' }), { status: 503 });
    assert.deepEqual(calls.map(c => c.path), ['/store/catalog-search']);
  });

  it('reports configured PostgreSQL search and hydrates only its ranked IDs', async () => {
    reply = request => request.path === '/store/catalog-search'
      ? { ids: ['prod_2', 'prod_1'], nextOffset: null, mode: 'postgres' }
      : { products: [{ id: 'prod_1' }, { id: 'prod_2' }, { id: 'prod_unrequested' }] };
    const result = await client().products.search({ query: 'chair' });
    assert.equal(result.mode, 'postgres');
    assert.deepEqual(result.products.map(p => p.id), ['prod_2', 'prod_1']);
    assert.equal(calls[0]?.path, '/store/catalog-search');
  });

  it('uses Store Products only for explicit off capability and does not discover for browse', async () => {
    reply = request => request.path === '/store/catalog-search'
      ? { mode: 'off' }
      : { products: [{ id: 'prod_basic' }], count: 15 };
    const api = client();
    await api.products.list({ order: 'newest' });
    assert.ok(calls.find(c => c.path === '/store/products'));
    assert.ok(calls.every(c => c.path !== '/store/catalog-search'));
    calls.length = 0;
    const found = await api.products.searchConfigured({ query: '  walnut  ', order: 'relevance', categoryId: 'pcat_living', offset: 12 });
    assert.equal(found.mode, undefined);
    assert.deepEqual(found.products.map(p => p.id), ['prod_basic']);
    assert.equal(found.nextOffset, 13);
    assert.deepEqual(calls.map(c => [c.method, c.path]), [['GET', '/store/catalog-search'], ['GET', '/store/products']]);
    assert.equal(calls[0]?.headers.get('x-publishable-api-key'), 'pk_web');
    assert.equal(calls[1]?.query.get('q'), 'walnut');
    assert.equal(calls[1]?.query.get('order'), '-created_at');
    assert.equal(calls[1]?.query.get('offset'), '12');
    assert.match(calls[1]?.query.toString() ?? '', /pcat_living/);
  });

  it('uses the configured PostgreSQL engine and never retries a Meilisearch failure with Store Products', async () => {
    reply = request => request.path === '/store/catalog-search'
      ? request.method === 'GET' ? { mode: 'postgres' } : { mode: 'postgres', ids: [], nextOffset: null }
      : assert.fail('no hydration needed');
    assert.equal((await client().products.searchConfigured({ query: 'walnut' })).mode, 'postgres');
    assert.deepEqual(calls.map(c => c.method), ['GET', 'POST']);

    calls.length = 0;
    reply = request => request.method === 'GET' && request.path === '/store/catalog-search'
      ? { mode: 'meilisearch' }
      : new Response(JSON.stringify({ message: 'temporarily unavailable' }), { status: 503 });
    await assert.rejects(client().products.searchConfigured({ query: 'walnut' }), { status: 503 });
    assert.deepEqual(calls.map(c => [c.method, c.path]), [['GET', '/store/catalog-search'], ['POST', '/store/catalog-search']]);
  });

  it('never interprets failed or unknown discovery as off', async () => {
    for (const discovery of [() => ({}), () => ({ mode: 'unknown' }), () => new Response('{}', { status: 404 }), () => new Response('{}', { status: 503 })]) {
      calls.length = 0;
      reply = discovery;
      await assert.rejects(client().products.searchConfigured({ query: 'walnut' }));
      assert.deepEqual(calls.map(c => [c.method, c.path]), [['GET', '/store/catalog-search']]);
    }
  });

  it('rejects malformed indexed search pages before requesting product hydration', async () => {
    const invalid = [
      null,
      { ids: ['prod_1'], nextOffset: null, mode: 'off' },
      { ids: [42], nextOffset: null, mode: 'meilisearch' },
      { ids: ['prod_1'], nextOffset: null, mode: 'unsupported' },
      { ids: ['prod_1'], nextOffset: 0, mode: 'meilisearch' },
    ];
    for (const page of invalid) {
      calls.length = 0;
      reply = () => page;
      await assert.rejects(client().products.search({ query: 'bench' }), /Invalid catalog search results/);
      assert.deepEqual(calls.map(c => c.path), ['/store/catalog-search']);
    }
  });

  it('does not fall back when the server predates indexed search', async () => {
    reply = () => new Response('{}', { status: 404 });
    await assert.rejects(client().products.search({ query: 'bench' }), { status: 404 });
    assert.deepEqual(calls.map(c => c.path), ['/store/catalog-search']);
  });

  it('does not treat discovery outages as a signal to use the legacy filter', async () => {
    reply = () => new Response(JSON.stringify({ message: 'temporarily unavailable' }), { status: 503 });
    const api = client();
    await assert.rejects(api.products.search({ query: 'chair' }), { status: 503 });
    assert.deepEqual(calls.map(c => [c.method, c.path]), [['POST', '/store/catalog-search']]);
  });

  it('asks for the Payload content, the region price and the stock on a product read', async () => {
    reply = () => ({ products: [{ id: 'prod_1', handle: 'arc-sofa' }] });
    const product = await client().products.byHandle('arc-sofa');
    assert.equal(product?.id, 'prod_1');
    const read = calls.find((c) => c.path === '/store/products')!;
    assert.equal(read.query.get('handle'), 'arc-sofa');
    assert.equal(read.query.get('region_id'), 'reg_us');
    const fields = read.query.get('fields')!.split(',');
    for (const field of ['*payload_product', '*variants.calculated_price', '+variants.inventory_quantity']) assert.ok(fields.includes(field), field);
    assert.equal(read.headers.get('x-publishable-api-key'), 'pk_web');
  });

  it('sends the signed-in customer token, and nothing for a guest', async () => {
    reply = () => ({ cart: cartWith([]) });
    await client('medusa-token').cart.retrieve('cart_1');
    await client().cart.retrieve('cart_1');
    const [signedIn, guest] = calls.filter((c) => c.path === '/store/carts/cart_1');
    assert.equal(signedIn!.headers.get('authorization'), 'Bearer medusa-token');
    assert.equal(guest!.headers.get('authorization'), null);
  });

  it('never sends a price, a total or a discount', async () => {
    reply = (call) => {
      if (call.path.endsWith('/delivery-slot')) return { hold: { id: 'b1', slot_id: 's', date: '2026-12-01', window: '8-12', expires_at: '2026-12-01T00:00:00Z' } };
      if (call.path === '/store/shipping-options') return { shipping_options: [{ id: 'so_return' }] };
      if (call.path === '/store/returns') return { return: { id: 'ret_1' } };
      if (call.path === '/store/payment-collections') return { payment_collection: { id: 'pc_1' } };
      if (call.path.endsWith('/payment-sessions')) return { payment_collection: { id: 'pc_1', payment_sessions: [] } };
      return { cart: cartWith([line('a', 1)]) };
    };
    const api = client();
    await api.cart.create();
    await api.cart.addLine('cart_1', 'variant_a', 2);
    await api.cart.setQuantity('cart_1', 'a', 3);
    await api.cart.applyPromotion('cart_1', 'WELCOME10');
    await api.cart.setAddress('cart_1', 'ada@atelier.test', { first_name: 'Ada', last_name: 'Guest', address_1: '1 Main Street', city: 'New York', province: 'us-ny', postal_code: '10001', country_code: 'us' });
    await api.cart.chooseShipping('cart_1', 'so_parcel');
    await api.cart.chooseShipping('cart_1', 'so_curbside', { vehicle: 'grey Volvo estate' });
    await api.cart.applyCredit('cart_1', 'ABCD-EFGH-JKMN-PQRS');
    await api.cart.applyCredit('cart_1');
    await api.cart.holdSlot('cart_1', 'dwin_1@2026-12-01');
    await api.cart.startPayment(cartWith([line('a', 1)]) as never, 'pp_system_default');
    await api.orders.requestReturn({ id: 'order_1', cart: { id: 'cart_1' } } as never, [{ id: 'item_1', quantity: 1 }]);
    const sent = calls.filter((c) => c.body !== undefined);
    assert.ok(sent.length >= 9);
    for (const call of sent) {
      const found = MONEY_KEYS.filter((k) => keys(call.body).has(k));
      assert.deepEqual(found, [], `${call.method} ${call.path} sent ${found.join(', ')}`);
    }
  });
});

describe('createBagStore', () => {
  it('adds two room pieces as one variant line and reports a missing piece', async () => {
    reply = (request) => request.path.endsWith('/room-lines') ? { cart: cartWith([line('oak', 2)]) } : { cart: cartWith([]) };
    const api = client();
    const bag = createBagStore({ client: async () => api, storage: memoryStorage() });
    const product = { title: 'Oak chair', variants: [{ medusaId: 'variant_oak', optionValues: [{ value: 'oak' }] }] };
    const result = await bag.getState().addRoomDocToBag({
      placements: [{ product, materialKey: 'oak' }, { product: { ...product }, materialKey: 'oak' }, { product: null, materialKey: 'oak' }],
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.skipped, [{ title: 'A piece', reason: 'This piece is no longer in the shop.' }]);
    const requests = calls.filter((request) => request.path.endsWith('/room-lines'));
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0]?.body, { items: [{ variant_id: 'variant_oak', quantity: 2 }] });
    assert.equal(bag.getState().count, 2);
  });

  it('creates the cart on the first add and keeps only its id, count and owner on the device', async () => {
    reply = (call) => (call.method === 'POST' && call.path === '/store/carts' ? { cart: cartWith([]) } : { cart: cartWith([line('a', 2)]) });
    const storage = memoryStorage();
    const bag = createBagStore({ client: async () => client(), storage });
    assert.equal(await bag.getState().add('variant_a', 2), true);
    assert.equal(bag.getState().count, 2);
    const kept = JSON.parse(storage.data.get('atelier-bag')!) as { state: Record<string, unknown> };
    assert.deepEqual(kept.state, { cartId: 'cart_1', count: 2, owner: null });
  });

  it('comes back to the same bag after a relaunch, and forgets one that was ordered', async () => {
    const storage = memoryStorage();
    storage.setItem('atelier-bag', JSON.stringify({ state: { cartId: 'cart_1', count: 3, owner: null }, version: 1 }));
    reply = () => ({ cart: cartWith([line('a', 3)]) });
    const bag = createBagStore({ client: async () => client(), storage });
    await bag.persist.rehydrate();
    assert.equal(bag.getState().count, 3, 'the badge has a count before the cart loads');
    await bag.getState().load();
    assert.equal(bag.getState().cart?.id, 'cart_1');

    reply = () => ({ cart: cartWith([line('a', 3)], { completed_at: '2026-11-29T10:00:00Z' }) });
    await bag.getState().load();
    assert.equal(bag.getState().cartId, null);
    assert.equal(bag.getState().count, 0);
  });

  it('forgets a cart Medusa no longer has, but keeps the bag when Medusa is unreachable', async () => {
    const storage = memoryStorage();
    const bag = createBagStore({ client: async () => client(), storage });
    bag.setState({ cartId: 'cart_1', count: 1 });
    reply = () => new Response(JSON.stringify({ message: 'down' }), { status: 503 });
    await bag.getState().load();
    assert.equal(bag.getState().cartId, 'cart_1');
    assert.equal(bag.getState().status, 'error');
    reply = () => new Response(JSON.stringify({ type: 'not_found', message: 'Cart id not found' }), { status: 404 });
    await bag.getState().load();
    assert.equal(bag.getState().cartId, null);
  });

  it('says a code was refused when Medusa leaves it off the cart', async () => {
    reply = () => ({ cart: cartWith([line('a', 1)]) });
    const bag = createBagStore({ client: async () => client(), storage: memoryStorage() });
    bag.setState({ cartId: 'cart_1' });
    assert.equal(await bag.getState().applyPromotion('NOPE'), false);
    assert.equal(bag.getState().error?.kind, 'refused');
    reply = () => ({ cart: cartWith([line('a', 1)], { promotions: [{ code: 'WELCOME10' }] }) });
    assert.equal(await bag.getState().applyPromotion(' welcome10 '), true);
    assert.equal(bag.getState().error, null);
  });
});

describe('createCheckoutStore', () => {
  it('keeps the bag when Medusa refuses the order, and forgets it once the order is placed', async () => {
    const storage = memoryStorage();
    const bag = createBagStore({ client: async () => client(), storage });
    const checkout = createCheckoutStore({ client: async () => client(), bag, storage });
    bag.setState({ cartId: 'cart_1', count: 1, cart: cartWith([line('a', 1)]) as never });

    reply = () => ({ type: 'cart', cart: cartWith([line('a', 1)]), error: { message: 'Payment authorization failed' } });
    assert.equal(await checkout.getState().place(), false);
    assert.equal(checkout.getState().error?.message, 'Payment authorization failed');
    assert.equal(bag.getState().cartId, 'cart_1');

    reply = () => ({ type: 'order', order: { id: 'order_1', display_id: 7 } });
    assert.equal(await checkout.getState().place(), true);
    assert.equal(checkout.getState().step, 'done');
    assert.equal(bag.getState().cartId, null);
    assert.deepEqual((JSON.parse(storage.data.get('atelier-checkout')!) as { state: unknown }).state, { orderId: 'order_1', receiptCartId: 'cart_1' });
  });

  it('restores only the matched guest receipt after reload, without repeating checkout', async () => {
    const storage = memoryStorage();
    storage.setItem('atelier-checkout', JSON.stringify({ state: { orderId: 'order_1', receiptCartId: 'cart_1' }, version: 1 }));
    reply = (request) => request.path.endsWith('/checkout-status')
      ? { order: { id: 'order_1', display_id: 7, total: 250, currency_code: 'usd' } }
      : new Response(JSON.stringify({ message: 'Sign-in required' }), { status: 401 });
    const bag = createBagStore({ client: async () => client(), storage });
    const restored = createCheckoutStore({ client: async () => client(), bag, storage });
    await restored.persist.rehydrate();
    await restored.getState().loadOrder();
    assert.equal(restored.getState().order?.display_id, 7);
    assert.deepEqual(calls.map((call) => [call.method, call.path]), [['GET', '/store/orders/order_1'], ['GET', '/store/carts/cart_1/checkout-status']]);
    assert.deepEqual((JSON.parse(storage.data.get('atelier-checkout')!) as { state: unknown }).state, { orderId: 'order_1', receiptCartId: 'cart_1' });
    restored.getState().reset();
    assert.equal(restored.getState().receiptCartId, null);
    assert.equal(restored.getState().order, null);
  });

  it('rejects a different order returned for a saved guest cart and leaves no visible details', async () => {
    const storage = memoryStorage();
    storage.setItem('atelier-checkout', JSON.stringify({ state: { orderId: 'order_1', receiptCartId: 'cart_1' }, version: 1 }));
    reply = (request) => request.path.endsWith('/checkout-status')
      ? { order: { id: 'order_other', display_id: 9 } }
      : new Response(JSON.stringify({ message: 'Order not found' }), { status: 404 });
    const bag = createBagStore({ client: async () => client(), storage });
    const restored = createCheckoutStore({ client: async () => client(), bag, storage });
    await restored.persist.rehydrate();
    await restored.getState().loadOrder();
    assert.equal(restored.getState().order, null);
    assert.equal(restored.getState().error?.kind, 'not-found');
  });
});

describe('gift cards, store credit and pickup', () => {
  it('sends the car with curbside, and only a code (or nothing) for credit', async () => {
    reply = () => ({ cart: cartWith([line('a', 1)]) });
    const api = client('medusa-token');
    await api.cart.chooseShipping('cart_1', 'so_curbside', { vehicle: 'grey Volvo estate' });
    await api.cart.applyCredit('cart_1', 'ABCD-EFGH-JKMN-PQRS');
    await api.cart.applyCredit('cart_1');
    await api.cart.removeCredit('cart_1', 'scacct_1');
    const shipping = calls.find((c) => c.path === '/store/carts/cart_1/shipping-methods')!;
    assert.deepEqual(shipping.body, { option_id: 'so_curbside', data: { vehicle: 'grey Volvo estate' } });
    const credit = calls.filter((c) => c.path === '/store/carts/cart_1/store-credit');
    assert.deepEqual(credit.map((c) => c.body), [{ code: 'ABCD-EFGH-JKMN-PQRS' }, {}]);
    assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === '/store/carts/cart_1/store-credit/scacct_1'));
    // The cart read after each change asks for the credit lines the checkout shows.
    const read = calls.find((c) => c.method === 'GET' && c.path === '/store/carts/cart_1')!;
    assert.ok(read.query.get('fields')!.split(',').includes('*credit_lines'));
  });

  it('reads only this store credit lines from the cart', () => {
    assert.deepEqual(
      cartCredits({
        credit_lines: [
          { id: 'cl_1', amount: '250', reference: 'store-credit', reference_id: 'scacct_1', metadata: { kind: 'gift_card', last4: 'PQRS' } },
          { id: 'cl_2', amount: 40, reference: 'store-credit', reference_id: 'scacct_2', metadata: { kind: 'store_credit', last4: null } },
          { id: 'cl_3', amount: 10, reference: 'something-else', reference_id: 'x' },
        ],
      }),
      [
        { id: 'cl_1', amount: 250, reference_id: 'scacct_1', kind: 'gift_card', last4: 'PQRS' },
        { id: 'cl_2', amount: 40, reference_id: 'scacct_2', kind: 'store_credit', last4: null },
      ],
    );
    assert.deepEqual(cartCredits(null), []);
  });

  it('drops the open payment when credit changes the total, and reports a refused code', async () => {
    const storage = memoryStorage();
    const bag = createBagStore({ client: async () => client(), storage });
    const checkout = createCheckoutStore({ client: async () => client(), bag, storage });
    bag.setState({ cartId: 'cart_1', count: 1, cart: cartWith([line('a', 1)]) as never });
    checkout.setState({ step: 'payment', payment: { providerId: 'pp_stripe_stripe', clientSecret: 'pi_secret' } });
    reply = () => ({ cart: cartWith([line('a', 1)], { credit_line_total: 250, total: 1000 }) });
    assert.equal(await checkout.getState().applyCredit('  ABCD-EFGH-JKMN-PQRS '), true);
    assert.equal(checkout.getState().payment, null);
    assert.equal((bag.getState().cart as { credit_line_total?: number }).credit_line_total, 250);
    assert.deepEqual(calls.find((c) => c.method === 'POST')!.body, { code: 'ABCD-EFGH-JKMN-PQRS' });

    reply = () => new Response(JSON.stringify({ message: 'That gift card code is not valid.' }), { status: 404 });
    assert.equal(await checkout.getState().applyCredit('NOPE'), false);
    assert.equal(checkout.getState().error?.message, 'That gift card code is not valid.');
  });

  it('skips delivery for a bag with nothing to ship and asks Medusa which lines ship', async () => {
    const storage = memoryStorage();
    const bag = createBagStore({ client: async () => client(), storage });
    const checkout = createCheckoutStore({ client: async () => client(), bag, storage });
    const download = { ...line('a', 1), requires_shipping: false };
    bag.setState({ cartId: 'cart_1', count: 1, cart: cartWith([download]) as never });
    reply = (request) => request.path.includes('payment-providers')
      ? { payment_providers: [{ id: 'pp_stripe_stripe' }] }
      : { cart: cartWith([download]) };
    assert.equal(await checkout.getState().submitAddress('a@example.com', { first_name: 'A', last_name: 'B', address_1: '1 Main St', city: 'New York', postal_code: '10001', country_code: 'us' } as never), true);
    assert.equal(checkout.getState().step, 'payment');
    assert.deepEqual(checkout.getState().options, []);
    assert.ok(!calls.some((c) => c.path.includes('shipping-options')));
    const update = calls.find((c) => c.method === 'POST' && c.path === '/store/carts/cart_1')!;
    assert.ok(update.query.get('fields')!.split(',').includes('+items.requires_shipping'));
    assert.equal(needsShipping({ items: [download, { ...line('b', 1), requires_shipping: true }] }), true);
    assert.equal(needsShipping({ items: [download] }), false);
  });

  it('reads the customer\'s downloads and gift cards and asks for one download by id', async () => {
    reply = (request) => request.path.endsWith('/download')
      ? { download: { url: 'https://files.example/guide.pdf', title: 'Care guide' } }
      : { grants: [{ id: 'dgrant_1', order_id: 'order_1', kind: 'download', title: 'Care guide', revoked: false, code: null, balance: null, currency_code: null, created_at: '2026-12-04' }] };
    const api = client('medusa-token');
    assert.equal((await api.orders.digital())[0]!.id, 'dgrant_1');
    assert.equal(calls.at(-1)!.path, '/store/identity/digital');
    assert.equal((await api.orders.download('dgrant_1')).url, 'https://files.example/guide.pdf');
    assert.equal(calls.at(-1)!.path, '/store/identity/digital/dgrant_1/download');
  });

  it('treats an order that is not collected from a store as no pickup', async () => {
    reply = () => new Response(JSON.stringify({ message: 'This order is not a pickup order.' }), { status: 404 });
    assert.equal(await client('medusa-token').orders.pickup('order_1'), null);
    reply = () => ({ pickup: { id: 'pkup_1', mode: 'curbside', status: 'arrived' } });
    assert.equal((await client('medusa-token').orders.arrived('order_1')).status, 'arrived');
    assert.equal(calls.at(-1)!.method, 'POST');
    assert.equal(calls.at(-1)!.path, '/store/identity/orders/order_1/pickup/arrived');
  });
});

