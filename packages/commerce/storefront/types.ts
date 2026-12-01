// Types for what the storefront reads from Medusa. Core Store API shapes are
// Medusa's own `HttpTypes` (@medusajs/types 2.23.1, the types
// @medusajs/js-sdk 2.23.1 declares its methods with). ATELIER's custom routes
// in apps/medusa/src/api/store are typed here from their handlers, and
// apps/medusa/integration-tests/http/storefront.spec.ts drives this package
// against a real Medusa, so a handler that drifts from these types fails it.
import type { HttpTypes } from '@medusajs/types';

export type StoreProduct = HttpTypes.StoreProduct;
export type StoreVariant = HttpTypes.StoreProductVariant;
export type StoreCart = HttpTypes.StoreCart;
export type StoreCartLineItem = HttpTypes.StoreCartLineItem;
export type StoreOrder = HttpTypes.StoreOrder;
export type StoreRegion = HttpTypes.StoreRegion;
export type StoreCollection = HttpTypes.StoreCollection;
export type StoreShippingOption = HttpTypes.StoreCartShippingOption;
export type StorePaymentCollection = HttpTypes.StorePaymentCollection;
export type StoreReturn = HttpTypes.StoreReturn;
export type StoreAddress = HttpTypes.StoreAddAddress;

/**
 * The Payload product document Medusa joins in through the read-only
 * `payload_product` link (apps/medusa/src/links/product-payload.ts). It is
 * Payload's REST JSON at depth 2, read by the payload module's `list`
 * (apps/medusa/src/modules/payload/service.ts), so packages/app reads it
 * with the same model as a direct Payload read.
 */
export type PayloadProductDoc = Record<string, unknown> & { product_id?: string };

export type StoreProductWithContent = StoreProduct & { payload_product?: PayloadProductDoc | null };

/** GET /store/carts/:id/delivery-slots (apps/medusa/src/api/store/carts/[id]/delivery-slots/route.ts). */
export interface DeliverySlot {
  /** `<window id>@YYYY-MM-DD`. */
  readonly id: string;
  readonly date: string;
  readonly window: { readonly id: string; readonly label: string; readonly start_hour: number; readonly end_hour: number };
  readonly remaining: number;
}

/** The cart's live hold, as the slots route reports it. */
export interface DeliveryHold {
  readonly id: string;
  readonly slot_id: string;
  readonly status: string;
  readonly expires_at: string | null;
}

/** POST /store/carts/:id/delivery-slot (apps/medusa/src/workflows/steps/hold-delivery-slot.ts). */
export interface HeldSlot {
  readonly id: string;
  readonly slot_id: string;
  readonly date: string;
  readonly window: string;
  readonly expires_at: string;
}

export type DeliverySlots =
  | { readonly available: false; readonly reason: string; readonly zone: null; readonly slots: readonly [] }
  | {
      readonly available: true;
      readonly zone: { readonly id: string; readonly name: string; readonly hold_minutes: number };
      readonly hold: DeliveryHold | null;
      readonly slots: readonly DeliverySlot[];
    };

/** The result of POST /store/carts/:id/complete: an order, or the cart back with the reason. */
export type CompleteResult =
  | { readonly type: 'order'; readonly order: StoreOrder }
  | { readonly type: 'cart'; readonly cart: StoreCart; readonly error: { readonly message: string; readonly name?: string; readonly type?: string } };
