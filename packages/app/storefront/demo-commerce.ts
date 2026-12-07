import { createCommerceClient, type CommerceClient } from '@acme/commerce/storefront/client';
import type {
  StoreCart,
  StoreCartLineItem,
  StoreOrder,
  StorePaymentCollection,
  StoreShippingOption,
} from '@acme/commerce/storefront/types';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { contentOrigin } from '../content/origin';
import { commerceStorage } from './commerce-env';
import { entitlementsTransport } from '../account/auth-client';

const store = commerceStorage();
const key = (id: string) => 'atelier-demo-' + id;
async function read<T>(id: string): Promise<T> {
  const value = await store.getItem(key(id));
  if (!value) throw new Error('Demo receipt or bag was not found on this device.');
  return JSON.parse(value) as T;
}
async function save<T extends { id: string }>(value: T) {
  await store.setItem(key(value.id), JSON.stringify(value));
  return value;
}
function totals(cart: StoreCart) {
  const total = (cart.items ?? []).reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  return save({ ...cart, subtotal: total, item_total: total, item_subtotal: total, total });
}
async function addLines(cartId: string, lines: readonly { variantId: string; quantity: number }[]) {
  const cart = await read<StoreCart>(cartId);
  const items = [...(cart.items ?? [])];
  const query = new URLSearchParams({
    'where[variants.medusaId][in]': lines.map((l) => l.variantId).join(','),
    depth: '0',
    limit: '100',
    'select[variants]': 'true',
    'select[handle]': 'true',
    'select[title]': 'true',
  });
  const synthetic = lines.filter((l) => l.variantId.startsWith('demo:'));
  const handles = synthetic.map((l) => l.variantId.split(':')[1]).filter(Boolean);
  if (handles.length) {
    query.delete('where[variants.medusaId][in]');
    query.set('where[or][0][handle][in]', handles.join(','));
    query.set('where[or][1][variants.medusaId][in]', lines.map((l) => l.variantId).join(','));
  }
  const response = await fetch(contentOrigin() + '/payload-api/products?' + query);
  if (!response.ok) throw new Error('The demo catalog could not be read.');
  const { docs } = (await response.json()) as {
    docs: { title: string; handle: string; variants: { medusaId: string; title: string }[] }[];
  };
  for (const { variantId, quantity } of lines) {
    const [, slug, finish] = variantId.startsWith('demo:') ? variantId.split(':') : [];
    const product = docs.find((doc) => (slug ? doc.handle === slug : doc.variants?.some((v) => v.medusaId === variantId)));
    const seed = SEED_PRODUCTS.find((p) => p.slug === product?.handle);
    if (!product || !seed || (finish && !seed.materialOptions.includes(finish))) throw new Error('This finish is unavailable.');
    const unitPrice = seed.priceFromUSDCents / 100;
    const existing = items.find((item) => item.id === variantId);
    const count = (existing?.quantity ?? 0) + quantity;
    const line = {
      id: variantId,
      variant_id: variantId,
      title: product.title,
      product_title: product.title,
      product_handle: product.handle,
      variant_title: finish ?? product.variants?.find((v) => v.medusaId === variantId)?.title,
      quantity: count,
      unit_price: unitPrice,
      total: unitPrice * count,
      subtotal: unitPrice * count,
      requires_shipping: true,
    } as StoreCartLineItem;
    if (existing) items[items.indexOf(existing)] = line;
    else items.push(line);
  }
  return totals({ ...cart, items });
}
export function demoCommerce(): CommerceClient {
  // Unimplemented merchant-only operations point at an inert path on our own host.
  const api = createCommerceClient({ baseUrl: (contentOrigin() || window.location.origin) + '/api/demo-unavailable', publishableKey: '' });
  const delivery = { id: 'demo_delivery', name: 'Simulated home delivery', amount: 0, type: { code: 'demo' } } as StoreShippingOption;
  return {
    ...api,
    cart: {
      ...api.cart,
      async create() {
        const res = await fetch(contentOrigin() + '/api/demo-orders', { method: 'POST', headers: { 'x-atelier-demo': 'cart' } });
        if (!res.ok) throw new Error('Demo cart is unavailable.');
        const { id } = (await res.json()) as { id: string };
        return totals({
          id,
          region_id: 'demo',
          currency_code: 'usd',
          items: [],
          shipping_total: 0,
          discount_total: 0,
          tax_total: 0,
        } as unknown as StoreCart);
      },
      retrieve: (id) => read<StoreCart>(id),
      addLine: (id, variantId, quantity) => addLines(id, [{ variantId, quantity }]),
      addLines,
      async setQuantity(id, line, quantity) {
        const cart = await read<StoreCart>(id);
        return totals({
          ...cart,
          items:
            cart.items?.map((i) =>
              i.id === line ? { ...i, quantity, subtotal: i.unit_price * quantity, total: i.unit_price * quantity } : i,
            ) ?? [],
        });
      },
      async removeLine(id, line) {
        const cart = await read<StoreCart>(id);
        return totals({ ...cart, items: cart.items?.filter((i) => i.id !== line) ?? [] });
      },
      async setAddress(id, email, address) {
        const cart = await read<StoreCart>(id);
        return save({ ...cart, email, shipping_address: address as StoreCart['shipping_address'] } as StoreCart);
      },
      async shippingOptions() {
        return [delivery];
      },
      async chooseShipping(id) {
        const cart = await read<StoreCart>(id);
        return save({ ...cart, shipping_methods: [{ shipping_option_id: delivery.id, name: delivery.name, amount: 0 }] } as StoreCart);
      },
      async paymentProviders() {
        return ['atelier_demo'];
      },
      async startPayment(cart, provider) {
        if (provider !== 'atelier_demo') throw new Error('Choose a test card.');
        await save({ ...cart, metadata: { demoApproved: true } });
        return { payment_sessions: [{ provider_id: provider, data: {} }] } as StorePaymentCollection;
      },
      async complete(id) {
        const cart = await read<StoreCart>(id);
        if (!cart.metadata?.demoApproved || !cart.items?.length) throw new Error('A test card and a piece are required.');
        const transport = entitlementsTransport();
        const res = await fetch(transport.baseUrl + '/api/demo-orders/' + encodeURIComponent(id), {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-atelier-demo': 'order', ...(await transport.headers?.()) },
          credentials: transport.credentials,
          body: JSON.stringify({
            lines: cart.items.map((i) => ({ handle: i.product_handle, variant: i.variant_id, finish: i.variant_title, quantity: i.quantity })),
          }),
        });
        if (!res.ok) throw new Error('Could not place the demo order.');
        const { createdAt, number } = (await res.json()) as { createdAt: string; number: number };
        const order = {
          ...cart,
          id: 'order-' + id,
          created_at: createdAt,
          display_id: number,
          status: 'completed',
          payment_status: 'captured',
          fulfillment_status: 'not_fulfilled',
        } as unknown as StoreOrder;
        await save(order);
        return { type: 'order', order };
      },
      async kitchenStatus() {
        return null;
      },
    },
    orders: { ...api.orders, retrieve: (id) => read<StoreOrder>(id) },
  };
}
