// A small stand-in for Medusa's Store API behind the SDK surface the adapter
// calls. It answers in Medusa's shapes and, like Medusa v2, in major units
// (34.95), so the adapter's conversion is exercised. It records every call so
// tests can check what the adapter sent. Ids and values are made up.
import type { MedusaStoreSdk } from '../medusa.ts';

export interface RecordedCall {
  readonly method: string;
  readonly args: readonly unknown[];
  readonly headers: Record<string, string> | undefined;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface FakeVariant {
  id: string;
  title: string;
  price: number;
  stock: number;
}

export function createFakeMedusa(currency = 'usd') {
  const calls: RecordedCall[] = [];
  const variants: FakeVariant[] = [
    { id: 'variant_fake_a', title: 'Oak', price: 34.95, stock: 10 },
    { id: 'variant_fake_b', title: 'Linen', price: 0.1 + 0.2, stock: 10 },
  ];
  let n = 0;
  const id = (prefix: string) => `${prefix}_fake_${++n}`;
  const carts = new Map<string, { id: string; items: { id: string; variant_id: string; quantity: number }[]; shipping: string | null; address: boolean; completed: string | null; session: { id: string; secret: string; amount: number } | null; outcome: 'pending' | 'succeeded' | 'failed' | 'requires_action' }>();
  const orders = new Map<string, { id: string; display_id: number; total: number; payment_status: string; items: Map<string, number> }>();
  const SHIPPING = { id: 'so_fake_ground', name: 'Ground', amount: 12.5 };
  const SLOTS = [
    { id: 'dwin_fake@2026-12-01', window: 'dwin_fake', date: '2026-12-01', remaining: 4 },
    { id: 'dwin_fake@2026-12-02', window: 'dwin_fake', date: '2026-12-02', remaining: 0 },
  ];
  const hold = new Map<string, { id: string; slot_id: string; status: string; expires_at: string }>();

  const record = (method: string, args: unknown[], headers?: Record<string, string>) => calls.push({ method, args, headers });
  const variant = (vid: string) => {
    const v = variants.find((x) => x.id === vid);
    if (!v) throw new HttpError(404, `Variant ${vid} not found`);
    return v;
  };
  const cartOf = (cid: string) => {
    const c = carts.get(cid);
    if (!c) throw new HttpError(404, `Cart ${cid} not found`);
    return c;
  };
  const round = (x: number) => Math.round(x * 100) / 100;
  // Like Medusa, a relation comes back only when the `fields` list names it.
  const cartBody = (c: ReturnType<typeof cartOf>, fields = '') => {
    const items = c.items.map((i) => {
      const v = variant(i.variant_id);
      return { id: i.id, variant_id: i.variant_id, title: v.title, product_title: 'Fake product', variant_title: v.title, quantity: i.quantity, unit_price: v.price, subtotal: round(v.price * i.quantity) };
    });
    const item_subtotal = round(items.reduce((s, i) => s + i.subtotal, 0));
    const shipping_total = c.shipping ? SHIPPING.amount : 0;
    const tax_total = c.address ? round(item_subtotal * 0.08) : 0;
    return {
      id: c.id,
      currency_code: currency,
      completed_at: c.completed ? '2026-11-29T00:00:00.000Z' : null,
      items,
      item_subtotal,
      subtotal: item_subtotal,
      discount_total: 0,
      shipping_total,
      tax_total,
      total: round(item_subtotal + shipping_total + tax_total),
      ...(fields.includes('shipping_address') ? { shipping_address: c.address ? { id: 'addr_fake' } : null } : {}),
      shipping_methods: c.shipping ? [{ id: 'sm_fake', shipping_option_id: c.shipping, amount: SHIPPING.amount }] : [],
    };
  };

  const sdk = {
    store: {
      product: {
        list: async (query: Record<string, unknown>, headers?: Record<string, string>) => {
          record('product.list', [query], headers);
          const all = [
            {
              id: 'prod_fake',
              handle: 'fake-chair',
              title: 'Fake chair',
              description: null,
              thumbnail: null,
              variants: variants.map((v) => ({ id: v.id, title: v.title, sku: null, manage_inventory: true, inventory_quantity: v.stock, calculated_price: { calculated_amount: v.price, currency_code: currency } })),
            },
          ];
          const products = query.handle === undefined ? all : all.filter((p) => p.handle === query.handle);
          return { products, count: products.length, offset: 0, limit: 20 };
        },
      },
      cart: {
        create: async (body: unknown, _q: unknown, headers?: Record<string, string>) => {
          record('cart.create', [body], headers);
          const c = { id: id('cart'), items: [], shipping: null, address: false, completed: null, session: null, outcome: 'pending' as const };
          carts.set(c.id, c);
          return { cart: { id: c.id } };
        },
        retrieve: async (cid: string, query: { fields?: string } | undefined, headers?: Record<string, string>) => {
          record('cart.retrieve', [cid], headers);
          return { cart: cartBody(cartOf(cid), query?.fields) };
        },
        update: async (cid: string, body: unknown, _q: unknown, headers?: Record<string, string>) => {
          record('cart.update', [cid, body], headers);
          cartOf(cid).address = true;
          return { cart: { id: cid } };
        },
        createLineItem: async (cid: string, body: { variant_id: string; quantity: number }, _q: unknown, headers?: Record<string, string>) => {
          record('cart.createLineItem', [cid, body], headers);
          const v = variant(body.variant_id);
          if (v.stock < body.quantity) throw new HttpError(400, 'Some variant does not have the required inventory');
          const c = cartOf(cid);
          c.items.push({ id: id('item'), variant_id: body.variant_id, quantity: body.quantity });
          c.session = null;
          return { cart: { id: cid } };
        },
        updateLineItem: async (cid: string, lid: string, body: { quantity: number }, _q: unknown, headers?: Record<string, string>) => {
          record('cart.updateLineItem', [cid, lid, body], headers);
          const item = cartOf(cid).items.find((i) => i.id === lid)!;
          item.quantity = body.quantity;
          cartOf(cid).session = null;
          return { cart: { id: cid } };
        },
        deleteLineItem: async (cid: string, lid: string, _q: unknown, headers?: Record<string, string>) => {
          record('cart.deleteLineItem', [cid, lid], headers);
          const c = cartOf(cid);
          c.items = c.items.filter((i) => i.id !== lid);
          c.session = null;
          return { id: lid, object: 'line-item', deleted: true, parent: { id: cid } };
        },
        addShippingMethod: async (cid: string, body: { option_id: string }, _q: unknown, headers?: Record<string, string>) => {
          record('cart.addShippingMethod', [cid, body], headers);
          if (body.option_id !== SHIPPING.id) throw new HttpError(400, 'Shipping option not available');
          cartOf(cid).shipping = body.option_id;
          return { cart: { id: cid } };
        },
        complete: async (cid: string, _q: unknown, headers?: Record<string, string>) => {
          // Medusa's complete route reads the order with a plain query, so its
          // answer has no computed payment_status (2.23.1 route.ts).
          record('cart.complete', [cid], headers);
          const c = cartOf(cid);
          if (c.completed) {
            const o = orders.get(c.completed)!;
            return { type: 'order', order: { id: o.id, display_id: o.display_id, status: 'pending', total: o.total, currency_code: currency } };
          }
          if (!c.session) throw new HttpError(400, 'No payment session');
          if (c.outcome !== 'succeeded') {
            // Medusa's authorize step answers "authorization failed" for a
            // session Stripe has not authorized yet, and "requires more" for
            // a PaymentIntent in requires_action.
            const requiresMore = c.outcome === 'requires_action';
            return {
              type: 'cart',
              cart: cartBody(c),
              error: requiresMore
                ? { name: 'Error', type: 'payment_requires_more_error', message: 'More information is required for payment' }
                : { name: 'Error', type: 'payment_authorization_error', message: 'Payment authorization failed' },
            };
          }
          const body = cartBody(c);
          const o = { id: id('order'), display_id: orders.size + 1, total: body.total, payment_status: 'authorized', items: new Map(c.items.map((i) => [i.id, i.quantity])) };
          orders.set(o.id, o);
          c.completed = o.id;
          return { type: 'order', order: { id: o.id, display_id: o.display_id, status: 'pending', total: o.total, currency_code: currency } };
        },
      },
      fulfillment: {
        listCartOptions: async (query: { cart_id: string }, headers?: Record<string, string>) => {
          record('fulfillment.listCartOptions', [query], headers);
          return { shipping_options: [{ id: SHIPPING.id, name: SHIPPING.name, amount: SHIPPING.amount, price_type: 'flat', calculated_price: { currency_code: currency } }] };
        },
      },
      payment: {
        initiatePaymentSession: async (cart: { id: string }, body: { provider_id: string }, _q: unknown, headers?: Record<string, string>) => {
          record('payment.initiatePaymentSession', [cart.id, body], headers);
          const c = cartOf(cart.id);
          const total = cartBody(c).total;
          c.session = { id: 'pi_fake_123', secret: 'pi_fake_123' + '_secret_fake', amount: total };
          c.outcome = 'pending';
          return { payment_collection: { id: 'paycol_fake', payment_sessions: [{ id: 'payses_fake', provider_id: body.provider_id, amount: total, currency_code: currency, data: { id: c.session.id, client_secret: c.session.secret } }] } };
        },
      },
      order: {
        retrieve: async (oid: string, _q: unknown, headers?: Record<string, string>) => {
          record('order.retrieve', [oid], headers);
          const o = orders.get(oid);
          if (!o) throw new HttpError(404, `Order ${oid} not found`);
          return { order: { id: o.id, display_id: o.display_id, status: 'pending', payment_status: o.payment_status, total: o.total, currency_code: currency } };
        },
      },
    },
    client: {
      fetch: async (path: string, init?: { method?: string; body?: unknown; headers?: Record<string, string> }) => {
        record(`fetch ${init?.method ?? 'GET'} ${path}`, [init?.body], init?.headers);
        const receipt = /^\/store\/carts\/([^/]+)\/checkout-status$/.exec(path);
        if (receipt?.[1]) {
          const cart = cartOf(decodeURIComponent(receipt[1]));
          const order = cart.completed && orders.get(cart.completed);
          if (!order) throw new HttpError(404, 'Checkout receipt not found');
          return { order: { id: order.id, display_id: order.display_id, status: 'pending', payment_status: order.payment_status, total: order.total, currency_code: currency } };
        }
        // apps/medusa's white-glove routes (M4), in its shapes: a cart with an
        // address is in the zone, and a hold needs a slot the zone offers.
        const slotsRoute = /^\/store\/carts\/([^/]+)\/delivery-slots?$/.exec(path);
        if (slotsRoute) {
          const c = cartOf(decodeURIComponent(slotsRoute[1]!));
          if (path.endsWith('/delivery-slots')) {
            if (!c.address) return { available: false, reason: 'White-glove delivery is offered in New York City only.', zone: null, slots: [] } as never;
            return {
              available: true,
              zone: { id: 'dzone_fake', name: 'New York City', hold_minutes: 30 },
              hold: hold.get(c.id) ?? null,
              slots: SLOTS.map((slot) => ({ id: slot.id, date: slot.date, window: { id: slot.window, label: '8 to 12', start_hour: 8, end_hour: 12 }, remaining: slot.remaining })),
            } as never;
          }
          const slotId = (init?.body as { slot_id?: string } | undefined)?.slot_id;
          const slot = SLOTS.find((s) => s.id === slotId);
          if (!slot) throw new HttpError(400, 'That delivery slot does not exist.');
          if (slot.remaining === 0) throw new HttpError(400, 'That delivery slot is full. Choose another slot.');
          const held = { id: id('dbook'), slot_id: slot.id, status: 'held', expires_at: '2026-12-01T13:30:00.000Z' };
          hold.set(c.id, held);
          return { hold: { id: held.id, slot_id: held.slot_id, date: slot.date, window: '8 to 12', expires_at: held.expires_at } } as never;
        }
        if (path !== '/store/returns') throw new HttpError(404, 'Not found');
        const body = init?.body as { order_id: string; items: { id: string; quantity: number }[] };
        const o = orders.get(body.order_id);
        if (!o) throw new HttpError(404, `Order ${body.order_id} not found`);
        for (const item of body.items) {
          const bought = o.items.get(item.id);
          if (bought === undefined) throw new HttpError(404, `Item ${item.id} not found`);
          if (item.quantity > bought) throw new HttpError(400, 'Cannot return more items than ordered');
        }
        return { return: { id: id('ret') } } as never;
      },
    },
  };

  return {
    sdk: sdk as unknown as MedusaStoreSdk,
    calls,
    settle(cartId: string, outcome: 'succeeded' | 'failed' | 'requires_action') {
      cartOf(cartId).outcome = outcome;
    },
    setPaymentStatus(orderId: string, status: string) {
      orders.get(orderId)!.payment_status = status;
    },
  };
}
