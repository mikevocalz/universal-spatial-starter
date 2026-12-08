// The one Medusa client web and native share (Prompt 3, M5). It wraps
// @medusajs/js-sdk 2.23.1 (`Client` and `Store`, dist/esm) and only ever sends
// choices: a variant and a quantity, an address, an option id, a slot id, a
// promotion code, a payment provider. Prices, totals, tax, discounts and stock
// come back from Medusa (law 3); nothing here computes or sends one.
import { Client } from '@medusajs/js-sdk/dist/esm/client.js';
import { Store } from '@medusajs/js-sdk/dist/esm/store/index.js';
import { CommerceError, toCommerceError } from './errors.ts';
import type { GroceryConsent, GroceryConsentChange, MenuChoice, RestaurantContext, RestaurantLocation, RestaurantMenu } from './restaurant.ts';
import type {
  CompleteResult,
  DeliverySlots,
  HeldSlot,
  StoreAddress,
  StoreCart,
  StoreOrder,
  StorePaymentCollection,
  StoreProductWithContent,
  StoreRegion,
  StoreReturn,
  StoreShippingOption,
} from './types.ts';

/**
 * Store API `fields` for a product page: the Payload document through the
 * `payload_product` link (allowed by apps/medusa/src/api/middlewares.ts),
 * each variant's price for the region and its stock in the key's sales
 * channel. `+`/`*` add to Medusa's defaults instead of replacing them.
 */
export const PRODUCT_FIELDS = '*variants.calculated_price,+variants.inventory_quantity,*variants.options,*variants.images,*options.values,*payload_product';
/** A product card: enough for a wishlist row. */
export const CARD_FIELDS = 'id,handle,title,thumbnail,variants.id,*variants.calculated_price,*payload_product';
/** Medusa's default cart plus each line's totals and whether it is shipped, which the bag and checkout read, and the gift card or store credit on it. */
export const CART_FIELDS = '+items.total,+items.subtotal,+items.requires_shipping,+credit_line_total,*credit_lines';
/** Orders with what tracking and returns read: fulfilments and per-item return counts. */
export const ORDER_FIELDS = '*items,*items.detail,*fulfillments,*shipping_methods,+fulfillment_status,+payment_status,+cart.id';
/** A completed guest cart yields only this receipt, never full order data. */
export type CheckoutReceipt = Pick<StoreOrder, 'id' | 'display_id' | 'status' | 'payment_status' | 'total' | 'currency_code'>;
/** Minimal kitchen view for the owner or capability holder of a completed cart. */
export type CheckoutKitchenStatus = {
  status: 'received' | 'accepted' | 'preparing' | 'ready' | 'handed_off' | 'rejected' | 'cancelled';
  status_text: string;
  fulfillment_mode: 'dine_in' | 'takeout' | 'pickup' | 'curbside' | 'delivery';
  received_at: string | null;
  promised_at: string | null;
  scheduled_for?: string | null;
  ready_at: string | null;
  handed_off_at: string | null;
  rejected_items: { title: string; quantity: number }[];
};

export type CatalogOrder = 'newest' | 'name-asc' | 'name-desc';
export type CatalogSearchOrder = 'relevance' | CatalogOrder;
export type CatalogSearchMode = 'meilisearch' | 'postgres';
export type CatalogPage = {
  readonly products: StoreProductWithContent[];
  readonly total?: number;
  readonly nextOffset: number | null;
  readonly mode?: CatalogSearchMode | undefined;
};
export type CatalogFilters = { readonly query?: string; readonly categoryId?: string; readonly order?: CatalogOrder; readonly offset?: number };
const CATALOG_ORDER: Readonly<Record<CatalogOrder, string>> = { newest: '-created_at', 'name-asc': 'title', 'name-desc': '-title' };
const CATALOG_PAGE_SIZE = 12;

export interface CommerceConfig {
  /** Medusa's origin, e.g. https://commerce.atelier.example. Public. */
  readonly baseUrl: string;
  /** The channel's publishable key (pk_…). Public by design: it names a sales channel, it grants nothing. */
  readonly publishableKey: string;
  /** The signed-in customer's Medusa token (packages/auth `createCommerceSession().token`), or null for a guest. */
  readonly customerToken?: () => Promise<string | null>;
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw toCommerceError(error);
  }
}

export { CommerceError, toCommerceError, type CommerceErrorKind } from './errors.ts';

export function createCommerceClient(config: CommerceConfig) {
  // `Client` and `Store` only. The SDK's `Medusa` class also builds `Admin` and
  // `Auth`, which a storefront never calls but which keep about 95 kB of code in
  // the app bundle: Metro cannot drop them from the class's constructor. The
  // package's exports map has no entry for these two files, so
  // patches/@medusajs__js-sdk@2.23.1.patch adds them.
  const client = new Client({
    baseUrl: config.baseUrl.replace(/\/$/, ''),
    publishableKey: config.publishableKey,
    // The customer token is minted per request by packages/auth and never
    // written to storage by the SDK.
    auth: { type: 'jwt', jwtTokenStorageMethod: 'nostore', fetchCredentials: 'omit' },
  });
  const sdk = { client, store: new Store(client) };

  async function headers(): Promise<Record<string, string>> {
    const token = (await config.customerToken?.()) ?? null;
    return token ? { authorization: `Bearer ${token}` } : {};
  }

  let region: Promise<StoreRegion> | null = null;
  /** The region that prices the bag: the one covering the US (apps/medusa/src/scripts/seed.ts `STORE.region`). */
  function usRegion(): Promise<StoreRegion> {
    region ??= call(async () => {
      const { regions } = await sdk.store.region.list({ fields: 'id,currency_code,*countries' } as never);
      const found = regions.find((r) => r.countries?.some((c) => c.iso_2 === 'us'));
      if (!found) throw new CommerceError('unavailable', 'No region covers the United States.');
      return found;
    }).catch((error: unknown) => {
      region = null;
      throw error;
    });
    return region;
  }

  async function loadProductsByIds(ids: readonly string[]): Promise<StoreProductWithContent[]> {
    if (ids.length === 0) return [];
    const { id: region_id } = await usRegion();
    return call(async () => {
      const { products: found } = await sdk.store.product.list({ id: [...ids], region_id, fields: CARD_FIELDS, limit: ids.length });
      return found as StoreProductWithContent[];
    });
  }

  async function listProductCards({ query, categoryId, order = 'newest', offset = 0 }: CatalogFilters = {}): Promise<CatalogPage> {
    const { id: region_id } = await usRegion();
    const q = query?.trim().slice(0, 120);
    return call(async () => {
      const reply = await sdk.store.product.list({
        region_id,
        fields: CARD_FIELDS,
        order: CATALOG_ORDER[order],
        limit: CATALOG_PAGE_SIZE,
        offset,
        ...(q ? { q } : {}),
        ...(categoryId ? { category_id: [categoryId] } : {}),
      });
      return {
        products: reply.products as StoreProductWithContent[],
        total: reply.count,
        nextOffset: offset + reply.products.length < reply.count && reply.products.length > 0 ? offset + reply.products.length : null,
      };
    });
  }

  /** Ranking comes from the server index; cards and regional price come from Store Products. */
  async function searchProductCards({ query, categoryId, order = 'relevance', offset = 0 }: Omit<CatalogFilters, 'order'> & { order?: CatalogSearchOrder }): Promise<CatalogPage> {
    const q = query?.trim().slice(0, 120) ?? '';
    if (q.length < 2) return { products: [], nextOffset: null };
    const ranked = await call(() => sdk.client.fetch<unknown>('/store/catalog-search', {
      method: 'POST',
      cache: 'no-store',
      body: { q, offset, sort: order, ...(categoryId ? { categoryId } : {}) },
    }));
    if (
      ranked === null || typeof ranked !== 'object' ||
      !('mode' in ranked) || (ranked.mode !== 'meilisearch' && ranked.mode !== 'postgres') ||
      !('ids' in ranked) || !Array.isArray(ranked.ids) || ranked.ids.length > CATALOG_PAGE_SIZE ||
      !ranked.ids.every((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128) ||
      !('nextOffset' in ranked) || (ranked.nextOffset !== null &&
        (typeof ranked.nextOffset !== 'number' || !Number.isSafeInteger(ranked.nextOffset) || ranked.nextOffset <= offset))
    ) {
      throw new CommerceError('unavailable', 'Invalid catalog search results.');
    }
    const loaded = await loadProductsByIds(ranked.ids);
    const cards = new Map(loaded.map((product) => [product.id, product]));
    return { products: ranked.ids.flatMap((id) => cards.get(id) ?? []), nextOffset: ranked.nextOffset, mode: ranked.mode };
  }

  const products = {
    /** Published products for this key and region; filter and order before paging. */
    list: listProductCards,
    search: searchProductCards,
    /** Use the existing Store Products lookup only when the server explicitly opts out of indexed search. */
    async searchConfigured({ query, categoryId, order = 'relevance', offset = 0 }: Omit<CatalogFilters, 'order'> & { order?: CatalogSearchOrder }): Promise<CatalogPage> {
      const q = query?.trim().slice(0, 120) ?? '';
      if (q.length < 2) return { products: [], nextOffset: null };
      const capability = await call(() => sdk.client.fetch<unknown>('/store/catalog-search', {
        method: 'GET',
        cache: 'no-store',
      }));
      if (capability === null || typeof capability !== 'object' || !('mode' in capability) ||
          (capability.mode !== 'off' && capability.mode !== 'meilisearch' && capability.mode !== 'postgres')) {
        throw new CommerceError('unavailable', 'Invalid catalog search capability.');
      }
      if (capability.mode === 'off') {
        return listProductCards({ query: q, categoryId, order: order === 'relevance' ? 'newest' : order, offset });
      }
      const page = await searchProductCards({ query: q, categoryId, order, offset });
      if (page.mode !== capability.mode) throw new CommerceError('unavailable', 'Catalog search configuration changed. Try again.');
      return page;
    },
    /** Only Medusa's public categories, kept separate from Payload page copy. */
    async categories(): Promise<{ id: string; name: string }[]> {
      return call(async () => {
        const reply = await sdk.client.fetch<{ product_categories: { id: string; name: string }[] }>(
          '/store/product-categories?fields=id%2Cname&limit=100',
        );
        return reply.product_categories;
      });
    },
    /** One published product by handle, with its Payload content and per-variant price and stock. */
    async byHandle(handle: string): Promise<StoreProductWithContent | null> {
      const { id: region_id } = await usRegion();
      return call(async () => {
        const { products: found } = await sdk.store.product.list({ handle, region_id, fields: PRODUCT_FIELDS, limit: 1 });
        return (found[0] as StoreProductWithContent | undefined) ?? null;
      });
    },
    /** Products by Medusa id, for the wishlist. Ids Medusa no longer sells are simply absent. */
    byIds: loadProductsByIds,
  };

  const restaurant = {
    async locations(): Promise<RestaurantLocation[]> {
      return call(async () => (await sdk.client.fetch<{ locations: RestaurantLocation[] }>('/store/restaurant/locations', { cache: 'no-store' })).locations);
    },
    async menu(locationId: string): Promise<{ menu: RestaurantMenu; products: StoreProductWithContent[] }> {
      const { id: region_id, currency_code } = await usRegion();
      return call(async () => {
        const menu = await sdk.client.fetch<RestaurantMenu>('/store/restaurant/menu', {
          query: { location_id: locationId, currency_code },
          cache: 'no-store',
        });
        const ids = Array.from(new Set(menu.items.map(({ product_id }) => product_id)));
        const products: StoreProductWithContent[] = [];
        for (let index = 0; index < ids.length; index += 25) {
          const page = ids.slice(index, index + 25);
          const reply = await sdk.store.product.list({ id: page, region_id, fields: PRODUCT_FIELDS, limit: page.length });
          products.push(...reply.products as StoreProductWithContent[]);
        }
        return { menu, products };
      });
    },
  };

  const cart = {
    async retrieve(id: string): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.retrieve(id, { fields: CART_FIELDS }, await headers())).cart);
    },
    async create(): Promise<StoreCart> {
      const { id: region_id } = await usRegion();
      return call(async () => (await sdk.store.cart.create({ region_id }, { fields: CART_FIELDS }, await headers())).cart);
    },
    async addLine(cartId: string, variantId: string, quantity: number): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.createLineItem(cartId, { variant_id: variantId, quantity }, { fields: CART_FIELDS }, await headers())).cart);
    },
    /**
     * Several lines in one request and one add-to-cart workflow
     * (apps/medusa/src/api/store/carts/[id]/room-lines/route.ts): every line
     * lands, or none does and the error says why.
     */
    async addLines(cartId: string, lines: readonly { readonly variantId: string; readonly quantity: number }[]): Promise<StoreCart> {
      return call(async () => {
        const reply = await sdk.client.fetch<{ cart: StoreCart }>(`/store/carts/${encodeURIComponent(cartId)}/room-lines`, {
          method: 'POST',
          body: { items: lines.map(({ variantId, quantity }) => ({ variant_id: variantId, quantity })) },
          headers: await headers(),
        });
        return reply.cart;
      });
    },
    async setRestaurant(cartId: string, context: RestaurantContext): Promise<void> {
      return call(async () => {
        await sdk.client.fetch(`/store/carts/${encodeURIComponent(cartId)}/restaurant`, {
          method: 'POST', body: context, headers: await headers(),
        });
      });
    },
    async addMenuItem(cartId: string, choice: MenuChoice): Promise<StoreCart> {
      return call(async () => (await sdk.client.fetch<{ cart: StoreCart }>(
        `/store/carts/${encodeURIComponent(cartId)}/menu-items`,
        { method: 'POST', body: choice, headers: await headers() },
      )).cart);
    },
    async groceryConsent(cartId: string, lineId: string): Promise<GroceryConsent | null> {
      return call(async () => (await sdk.client.fetch<{ consent: GroceryConsent | null }>(
        `/store/carts/${encodeURIComponent(cartId)}/grocery-substitution-consent`,
        { query: { line_id: lineId }, headers: await headers(), cache: 'no-store' },
      )).consent);
    },
    async setGroceryConsent(cartId: string, change: GroceryConsentChange): Promise<GroceryConsent> {
      return call(async () => (await sdk.client.fetch<{ consent: GroceryConsent }>(
        `/store/carts/${encodeURIComponent(cartId)}/grocery-substitution-consent`,
        { method: 'POST', body: change, headers: await headers() },
      )).consent);
    },
    async setQuantity(cartId: string, lineId: string, quantity: number): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.updateLineItem(cartId, lineId, { quantity }, { fields: CART_FIELDS }, await headers())).cart);
    },
    async removeLine(cartId: string, lineId: string): Promise<StoreCart> {
      return call(async () => {
        const reply = await sdk.store.cart.deleteLineItem(cartId, lineId, { fields: CART_FIELDS }, await headers());
        if (!reply.parent) throw new CommerceError('unavailable', 'The bag did not come back after removing the line.');
        return reply.parent;
      });
    },
    async applyPromotion(cartId: string, code: string): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.addPromotions(cartId, { promo_codes: [code] }, { fields: CART_FIELDS }, await headers())).cart);
    },
    async removePromotion(cartId: string, code: string): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.removePromotions(cartId, { promo_codes: [code] }, { fields: CART_FIELDS }, await headers())).cart);
    },
    /** Contact and delivery address. The billing address is the delivery address. */
    async setAddress(cartId: string, email: string, address: StoreAddress): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.update(cartId, { email, shipping_address: address, billing_address: address }, { fields: CART_FIELDS }, await headers())).cart);
    },
    async shippingOptions(cartId: string): Promise<StoreShippingOption[]> {
      return call(async () => (await sdk.store.fulfillment.listCartOptions({ cart_id: cartId }, await headers())).shipping_options);
    },
    /** `data` carries what an option asks of the shopper: the car for curbside pickup (`{ vehicle }`). */
    async chooseShipping(cartId: string, optionId: string, data?: Record<string, string>): Promise<StoreCart> {
      return call(async () => (await sdk.store.cart.addShippingMethod(cartId, { option_id: optionId, ...(data ? { data } : {}) }, { fields: CART_FIELDS }, await headers())).cart);
    },
    /**
     * Puts a gift card on the bag by its code, or with no code the signed-in
     * customer's store credit (apps/medusa/src/api/store/carts/[id]/store-credit).
     * Medusa decides how much it covers; nothing is spent until the order is placed.
     */
    async applyCredit(cartId: string, code?: string): Promise<StoreCart> {
      return call(async () => {
        await sdk.client.fetch(`/store/carts/${encodeURIComponent(cartId)}/store-credit`, { method: 'POST', body: code ? { code } : {}, headers: await headers() });
        return (await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS }, await headers())).cart;
      });
    },
    async removeCredit(cartId: string, accountId: string): Promise<StoreCart> {
      return call(async () => {
        await sdk.client.fetch(`/store/carts/${encodeURIComponent(cartId)}/store-credit/${encodeURIComponent(accountId)}`, { method: 'DELETE', headers: await headers() });
        return (await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS }, await headers())).cart;
      });
    },
    async deliverySlots(cartId: string): Promise<DeliverySlots> {
      return call(async () => sdk.client.fetch<DeliverySlots>(`/store/carts/${encodeURIComponent(cartId)}/delivery-slots`, { headers: await headers() }));
    },
    async holdSlot(cartId: string, slotId: string): Promise<HeldSlot> {
      return call(async () => {
        const reply = await sdk.client.fetch<{ hold: HeldSlot }>(`/store/carts/${encodeURIComponent(cartId)}/delivery-slot`, {
          method: 'POST',
          body: { slot_id: slotId },
          headers: await headers(),
        });
        return reply.hold;
      });
    },
    /** The payment providers the cart's region offers, by id. */
    async paymentProviders(regionId: string): Promise<string[]> {
      return call(async () => (await sdk.store.payment.listPaymentProviders({ region_id: regionId }, await headers())).payment_providers.map((p) => p.id));
    },
    /**
     * Opens a payment session for the bag's total with one provider. For
     * Stripe, the session's `data.client_secret` is what Stripe's Payment
     * Element and PaymentSheet confirm.
     */
    async startPayment(current: StoreCart, providerId: string): Promise<StorePaymentCollection> {
      return call(async () => (await sdk.store.payment.initiatePaymentSession(current, { provider_id: providerId }, {}, await headers())).payment_collection);
    },
    /** Places the order. A refusal (declined payment, a slot that lapsed, stock gone) comes back as `type: 'cart'`. */
    async complete(cartId: string): Promise<CompleteResult> {
      return call(async () => (await sdk.store.cart.complete(cartId, {}, await headers())) as CompleteResult);
    },
    async kitchenStatus(cartId: string): Promise<CheckoutKitchenStatus | null> {
      return call(async () => (await sdk.client.fetch<{ kitchen: CheckoutKitchenStatus | null }>(`/store/carts/${encodeURIComponent(cartId)}/kitchen-status`, { headers: await headers() })).kitchen);
    },
    async checkoutReceipt(cartId: string): Promise<CheckoutReceipt> {
      return call(async () => (await sdk.client.fetch<{ order: CheckoutReceipt }>(`/store/carts/${encodeURIComponent(cartId)}/checkout-status`, { headers: await headers() })).order);
    },
  };

  const orders = {
    /** The signed-in customer's orders, newest first. */
    async list(): Promise<StoreOrder[]> {
      return call(async () => (await sdk.store.order.list({ fields: ORDER_FIELDS, order: '-created_at', limit: 50 } as never, await headers())).orders);
    },
    async retrieve(id: string): Promise<StoreOrder> {
      return call(async () => (await sdk.store.order.retrieve(id, { fields: ORDER_FIELDS }, await headers())).order);
    },
    /** Deliveries with tracking numbers, returns and exchanges on one of the customer's orders (apps/medusa/src/api/store/identity/orders/[id]/status). */
    async status(orderId: string): Promise<OrderStatus> {
      return call(async () => sdk.client.fetch<OrderStatus>(`/store/identity/orders/${encodeURIComponent(orderId)}/status`, { headers: await headers() }));
    },
    /** The store's return reasons (GET /store/return-reasons): Medusa data an admin keeps, never app copy. */
    /** Where a pickup or curbside order stands (apps/medusa/src/api/store/identity/orders/[id]/pickup), or null for a delivered order. */
    async pickup(orderId: string): Promise<OrderPickup | null> {
      return call(async () => {
        try {
          return (await sdk.client.fetch<{ pickup: OrderPickup }>(`/store/identity/orders/${encodeURIComponent(orderId)}/pickup`, { headers: await headers() })).pickup;
        } catch (error) {
          if (toCommerceError(error).kind === 'not-found') return null;
          throw error;
        }
      });
    },
    /** A curbside customer is outside. Saying it twice changes nothing. */
    async arrived(orderId: string): Promise<OrderPickup> {
      return call(async () => (await sdk.client.fetch<{ pickup: OrderPickup }>(`/store/identity/orders/${encodeURIComponent(orderId)}/pickup/arrived`, { method: 'POST', headers: await headers() })).pickup);
    },
    /** The signed-in customer's store credit and gift card balances. */
    async storeCredit(): Promise<CreditAccount[]> {
      return call(async () => (await sdk.client.fetch<{ accounts: CreditAccount[] }>('/store/identity/store-credit', { headers: await headers() })).accounts);
    },
    /** The signed-in customer's downloads and gift cards bought as products (apps/medusa/src/api/store/identity/digital). */
    async digital(): Promise<DigitalGrant[]> {
      return call(async () => (await sdk.client.fetch<{ grants: DigitalGrant[] }>('/store/identity/digital', { headers: await headers() })).grants);
    },
    /** Where one of the customer's downloads is served from. */
    async download(grantId: string): Promise<{ url: string; title: string }> {
      return call(async () => (await sdk.client.fetch<{ download: { url: string; title: string } }>(`/store/identity/digital/${encodeURIComponent(grantId)}/download`, { headers: await headers() })).download);
    },
    async returnReasons(): Promise<ReturnReason[]> {
      return call(async () => (await sdk.client.fetch<{ return_reasons: ReturnReason[] }>('/store/return-reasons', { query: { fields: 'id,value,label,description' }, headers: await headers() })).return_reasons);
    },
    /** Requests a return of delivered items, sent back by the region's return option. A reason is optional. */
    async requestReturn(order: StoreOrder & { cart?: { id: string } | null }, items: readonly { id: string; quantity: number; reasonId?: string | null }[]): Promise<StoreReturn> {
      return call(async () => {
        const cartId = order.cart?.id;
        if (!cartId) throw new CommerceError('refused', 'This order has no return options.');
        const { shipping_options } = await sdk.store.fulfillment.listCartOptions({ cart_id: cartId, is_return: true } as never, await headers());
        const option = shipping_options[0];
        if (!option) throw new CommerceError('refused', 'This order has no return options.');
        const reply = await sdk.client.fetch<{ return: StoreReturn }>('/store/returns', {
          method: 'POST',
          body: { order_id: order.id, items: items.map(({ id, quantity, reasonId }) => ({ id, quantity, ...(reasonId ? { reason_id: reasonId } : {}) })), return_shipping: { option_id: option.id } },
          headers: await headers(),
        });
        return reply.return;
      });
    },
  };

  return { sdk, region: usRegion, products, cart, orders, restaurant };
}

/** One row of GET /store/return-reasons, with the fields the storefront asks for. */
export interface ReturnReason {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly description: string | null;
}

/** GET /store/identity/orders/:id/status. */
export interface OrderStatus {
  readonly fulfillments: readonly {
    readonly id: string;
    readonly created_at: string;
    readonly shipped_at: string | null;
    readonly delivered_at: string | null;
    readonly canceled_at: string | null;
    readonly tracking: readonly { readonly number: string; readonly url: string | null }[];
  }[];
  readonly returns: readonly { readonly id: string; readonly status: string; readonly created_at: string; readonly items: readonly { readonly item_id: string; readonly quantity: number }[] }[];
  readonly exchanges: readonly {
    readonly id: string;
    readonly created_at: string;
    readonly canceled_at: string | null;
    readonly additional_items: readonly { readonly title: string; readonly quantity: number }[];
  }[];
}

/** GET /store/identity/orders/:id/pickup. */
export interface OrderPickup {
  readonly id: string;
  readonly mode: 'pickup' | 'curbside';
  readonly status: 'preparing' | 'ready' | 'arrived' | 'collected' | 'canceled';
  readonly vehicle: string | null;
  readonly ready_at: string | null;
  readonly arrived_at: string | null;
  readonly collected_at: string | null;
  readonly location: { readonly id: string; readonly name: string; readonly address?: { readonly address_1?: string | null; readonly city?: string | null; readonly postal_code?: string | null } | null } | null;
}

/** GET /store/identity/store-credit. */
export interface CreditAccount {
  readonly id: string;
  readonly kind: 'gift_card' | 'store_credit';
  readonly currency_code: string;
  readonly code_last4: string | null;
  readonly balance: number;
}

/** GET /store/identity/digital: a download or a gift card an order granted. */
export interface DigitalGrant {
  readonly id: string;
  readonly order_id: string;
  readonly kind: 'download' | 'gift_card';
  readonly title: string;
  /** A cancelled order's grant: its download is closed and its gift card stopped. */
  readonly revoked: boolean;
  /** Gift cards only. */
  readonly code: string | null;
  readonly balance: number | null;
  readonly currency_code: string | null;
  readonly created_at: string;
}

export type CommerceClient = ReturnType<typeof createCommerceClient>;
