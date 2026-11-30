// Typed Medusa fixtures for the commerce screens' render tests: the Storybook
// stories (web, packages/app/screens/**/*.stories.tsx) and the jest-expo
// tests (native, packages/app/screens/__native_tests__). Every object is the
// storefront's real type from @acme/commerce/storefront/types, so a Medusa type change
// that the screens would feel breaks these fixtures at typecheck.
//
// Amounts are Medusa v2's: the currency's main unit (3495 is $3,495).
import type {
  DeliverySlots,
  StoreCart,
  StoreCartLineItem,
  StoreOrder,
  StoreProductWithContent,
  StoreShippingOption,
} from '@acme/commerce/storefront/types';

type StoreOrderLineItem = NonNullable<StoreOrder['items']>[number];
type StoreProductVariant = NonNullable<StoreProductWithContent['variants']>[number];

const STAMP = '2026-11-20T15:00:00.000Z';

const CART_TOTALS = {
  original_item_total: 0,
  original_item_subtotal: 0,
  original_item_tax_total: 0,
  item_total: 0,
  item_subtotal: 0,
  item_tax_total: 0,
  original_total: 0,
  original_subtotal: 0,
  original_tax_total: 0,
  total: 0,
  subtotal: 0,
  tax_total: 0,
  discount_total: 0,
  discount_tax_total: 0,
  gift_card_total: 0,
  gift_card_tax_total: 0,
  shipping_total: 0,
  shipping_subtotal: 0,
  shipping_tax_total: 0,
  original_shipping_total: 0,
  original_shipping_subtotal: 0,
  original_shipping_tax_total: 0,
} satisfies Partial<StoreCart>;

export interface LineSpec {
  readonly id: string;
  readonly title: string;
  readonly handle: string;
  readonly variant: string;
  readonly quantity: number;
  /** Medusa's line total, main currency unit. */
  readonly total: number;
}

/** The two-line bag the bag and checkout tests read: a sofa and a lamp. */
export const BAG_LINES: readonly LineSpec[] = [
  { id: 'item_arc', title: 'Arc Modular Sofa', handle: 'arc-sofa', variant: 'Ivory bouclé', quantity: 1, total: 3495 },
  { id: 'item_halo', title: 'Halo Floor Lamp', handle: 'halo-floor-lamp', variant: 'Brass', quantity: 2, total: 1250 },
];

/** A Medusa cart with `lines`, priced in USD. Totals follow the lines unless overridden. */
export function cartFixture(lines: readonly LineSpec[] = BAG_LINES, overrides: Partial<StoreCart> = {}): StoreCart {
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  const cart: StoreCart = {
    ...CART_TOTALS,
    id: 'cart_01',
    region_id: 'reg_us',
    currency_code: 'usd',
    email: undefined,
    promotions: [],
    item_subtotal: subtotal,
    item_total: subtotal,
    subtotal,
    total: subtotal,
    items: [],
    ...overrides,
  };
  cart.items = lines.map((line): StoreCartLineItem => ({
    id: line.id,
    title: line.variant,
    product_title: line.title,
    product_handle: line.handle,
    variant_title: line.variant,
    quantity: line.quantity,
    unit_price: line.total / line.quantity,
    total: line.total,
    subtotal: line.total,
    requires_shipping: true,
    is_discountable: true,
    is_tax_inclusive: false,
    cart,
    cart_id: cart.id,
  }));
  return cart;
}

/** A cart with an address on it, as Medusa answers after the address step. */
export function addressedCartFixture(): StoreCart {
  return cartFixture(BAG_LINES, {
    email: 'ada@example.com',
    shipping_address: {
      id: 'addr_01',
      first_name: 'Ada',
      last_name: 'Lovelace',
      address_1: '12 Crosby Street',
      city: 'New York',
      province: 'us-ny',
      postal_code: '10013',
      country_code: 'us',
      created_at: STAMP,
      updated_at: STAMP,
    },
  });
}

function shippingOption(id: string, name: string, amount: number, code: string, description: string): StoreShippingOption {
  return {
    id,
    name,
    price_type: 'flat',
    service_zone_id: 'serzo_us',
    shipping_profile_id: 'sp_default',
    provider_id: 'manual_manual',
    data: null,
    type: { id: `sotype_${code}`, label: name, description, code },
    provider: { id: 'manual_manual', is_enabled: true },
    amount,
    prices: [],
    calculated_price: {
      id: `cp_${id}`,
      calculated_amount: amount,
      original_amount: amount,
      original_amount_with_tax: amount,
      original_amount_without_tax: amount,
      currency_code: 'usd',
    },
    insufficient_inventory: false,
  };
}

/** Parcel (free) and white-glove ($250) delivery, as GET /store/shipping-options answers for a New York ZIP. */
export const SHIPPING_OPTIONS: readonly StoreShippingOption[] = [
  shippingOption('so_parcel', 'Parcel delivery', 0, 'standard', 'Five to eight working days, to the door.'),
  shippingOption('so_white_glove', 'White-glove delivery', 250, 'white-glove', 'Two people carry it in, unwrap it and take the packing away.'),
];

/** Two windows on one day in the New York zone; the afternoon has one place left. */
export const DELIVERY_SLOTS: DeliverySlots = {
  available: true,
  zone: { id: 'zone_nyc', name: 'New York City', hold_minutes: 15 },
  hold: null,
  slots: [
    { id: 'morning@2026-12-03', date: '2026-12-03', window: { id: 'morning', label: '8 am to 12 pm', start_hour: 8, end_hour: 12 }, remaining: 3 },
    { id: 'afternoon@2026-12-03', date: '2026-12-03', window: { id: 'afternoon', label: '12 pm to 4 pm', start_hour: 12, end_hour: 16 }, remaining: 1 },
  ],
};

/** A cart whose shipping method is the white-glove option, so the slot picker opens. */
export function whiteGloveCartFixture(): StoreCart {
  const cart = addressedCartFixture();
  cart.shipping_methods = [
    {
      id: 'sm_01',
      cart_id: cart.id,
      name: 'White-glove delivery',
      amount: 250,
      is_tax_inclusive: false,
      shipping_option_id: 'so_white_glove',
      created_at: STAMP,
      updated_at: STAMP,
    },
  ];
  return cart;
}

const ORDER_TOTALS = {
  original_item_total: 3495,
  original_item_subtotal: 3495,
  original_item_tax_total: 0,
  item_total: 3495,
  item_subtotal: 3495,
  item_tax_total: 0,
  item_discount_total: 0,
  original_total: 3745,
  original_subtotal: 3495,
  original_tax_total: 0,
  total: 3745,
  subtotal: 3495,
  tax_total: 0,
  discount_total: 0,
  discount_tax_total: 0,
  gift_card_total: 0,
  gift_card_tax_total: 0,
  shipping_total: 250,
  shipping_subtotal: 250,
  shipping_tax_total: 0,
  shipping_discount_total: 0,
  original_shipping_total: 250,
  original_shipping_subtotal: 250,
  original_shipping_tax_total: 0,
  credit_line_total: 0,
} satisfies Partial<StoreOrder>;

/** Order 7: one Arc sofa with white-glove delivery, placed by ada@example.com. */
export function orderFixture(overrides: Partial<StoreOrder> = {}): StoreOrder {
  const order: StoreOrder = {
    ...ORDER_TOTALS,
    id: 'order_01',
    display_id: 7,
    region_id: 'reg_us',
    customer_id: null,
    sales_channel_id: 'sc_web',
    email: 'ada@example.com',
    currency_code: 'usd',
    status: 'pending',
    payment_status: 'captured',
    fulfillment_status: 'not_fulfilled',
    summary: {
      pending_difference: 0,
      current_order_total: 3745,
      original_order_total: 3745,
      transaction_total: 3745,
      paid_total: 3745,
      refunded_total: 0,
      accounting_total: 3745,
    },
    items: [],
    shipping_methods: null,
    created_at: STAMP,
    updated_at: STAMP,
    ...overrides,
  };
  const item: StoreOrderLineItem = {
    id: 'ordli_arc',
    title: 'Ivory bouclé',
    subtitle: null,
    thumbnail: null,
    variant_id: 'var_ivory',
    product_id: 'prod_arc',
    product_title: 'Arc Modular Sofa',
    product_description: null,
    product_subtitle: null,
    product_type_id: null,
    product_type: null,
    product_collection: null,
    product_handle: 'arc-sofa',
    variant_sku: null,
    variant_barcode: null,
    variant_title: 'Ivory bouclé',
    variant_option_values: null,
    requires_shipping: true,
    is_discountable: true,
    is_tax_inclusive: false,
    unit_price: 3495,
    quantity: 1,
    created_at: new Date(STAMP),
    updated_at: new Date(STAMP),
    metadata: null,
    original_total: 3495,
    original_subtotal: 3495,
    original_tax_total: 0,
    item_total: 3495,
    item_subtotal: 3495,
    item_tax_total: 0,
    total: 3495,
    subtotal: 3495,
    tax_total: 0,
    discount_total: 0,
    discount_tax_total: 0,
    refundable_total: 3495,
    refundable_total_per_unit: 3495,
    detail: undefined as never,
  };
  item.detail = {
    id: 'orditem_arc',
    item_id: item.id,
    // Medusa types the back-reference as BaseOrderLineItem & StoreOrderLineItem,
    // which no store line satisfies (StoreProductCategory lacks Base's
    // is_active and is_internal); it is the same line object at runtime.
    item: item as StoreOrderLineItem['detail']['item'],
    quantity: 1,
    fulfilled_quantity: 0,
    delivered_quantity: 0,
    shipped_quantity: 0,
    return_requested_quantity: 0,
    return_received_quantity: 0,
    return_dismissed_quantity: 0,
    written_off_quantity: 0,
    metadata: null,
    created_at: new Date(STAMP),
    updated_at: new Date(STAMP),
  };
  order.items = [item];
  return order;
}

function variant(id: string, value: string, amount: number, stock: number): StoreProductVariant {
  return {
    id,
    title: value,
    sku: null,
    barcode: null,
    ean: null,
    upc: null,
    thumbnail: null,
    allow_backorder: false,
    manage_inventory: true,
    inventory_quantity: stock,
    hs_code: null,
    origin_country: null,
    mid_code: null,
    material: null,
    weight: null,
    length: null,
    height: null,
    width: null,
    options: [{ id: `optval_${value}`, value, option_id: 'opt_material' }],
    calculated_price: {
      id: `cp_${id}`,
      calculated_amount: amount,
      original_amount: amount,
      original_amount_with_tax: amount,
      original_amount_without_tax: amount,
      currency_code: 'usd',
    },
    created_at: STAMP,
    updated_at: STAMP,
    deleted_at: null,
  };
}

/** The Payload product document Medusa joins in as `payload_product`. */
export const ARC_PAYLOAD_DOC = {
  id: 3,
  product_id: 'prod_arc',
  handle: 'arc-sofa',
  title: 'Arc Modular Sofa',
  collection: 'Soft Forms',
  designNote: 'A low modular sofa on a slim oak plinth.',
  gallery: [],
  options: [{ id: 9, medusaId: 'opt_material', title: 'Upholstery' }],
  materials: [
    { key: 'ivory-boucle', name: 'Ivory bouclé', swatch: null },
    { key: 'sage-wool', name: 'Sage wool', swatch: null },
  ],
  layout: [],
} as const;

/**
 * The Arc sofa as GET /store/products answers: two materials, ivory bouclé
 * sold out ($3,495) and sage wool in stock ($3,295). `payload` is the joined
 * Payload document, or null when none is published.
 */
export function productFixture(payload: Record<string, unknown> | null = { ...ARC_PAYLOAD_DOC }): StoreProductWithContent {
  return {
    id: 'prod_arc',
    title: 'Arc Modular Sofa (Medusa)',
    handle: 'arc-sofa',
    subtitle: null,
    description: 'Medusa description',
    is_giftcard: false,
    status: 'published',
    thumbnail: null,
    width: 2400,
    weight: null,
    length: 980,
    height: 720,
    origin_country: null,
    hs_code: null,
    mid_code: null,
    material: null,
    collection_id: null,
    type_id: null,
    discountable: true,
    external_id: null,
    created_at: STAMP,
    updated_at: STAMP,
    deleted_at: null,
    images: [],
    options: [
      {
        id: 'opt_material',
        title: 'Material',
        is_exclusive: false,
        values: [
          { id: 'optval_ivory-boucle', value: 'ivory-boucle', option_id: 'opt_material' },
          { id: 'optval_sage-wool', value: 'sage-wool', option_id: 'opt_material' },
        ],
      },
    ],
    variants: [variant('var_ivory', 'ivory-boucle', 3495, 0), variant('var_sage', 'sage-wool', 3295, 4)],
    payload_product: payload,
  };
}
