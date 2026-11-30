// Compile-time checks, run by `tsc --noEmit` (typecheck), never imported.
import type { ClientCapture, ServerCapture } from './types.ts';

declare const capture: ClientCapture;
declare const serverCapture: ServerCapture;

export function clientCaptureTypes() {
  capture('showroom_viewed');
  capture('showroom_viewed', { entry_point: 'tab' });
  capture('product_viewed', { product_slug: 'oak-bench' });
  // @ts-expect-error server-only events are not client events
  capture('purchase_completed', { order_id: 'o', revenue_minor: 1, currency: 'USD', item_count: 1, provider: 'stripe' });
  // @ts-expect-error subscription lifecycle events are server-only
  capture('subscription_activated', { plan_id: 'p', store: 'web', period: 'annual', provider: 'revenuecat' });
  // @ts-expect-error a required property is missing
  capture('product_viewed', {});
  // @ts-expect-error not a declared value
  capture('product_variant_selected', { product_slug: 'a', variant_type: 'texture', variant_id: 'b' });
  // @ts-expect-error undeclared properties are not accepted
  capture('product_viewed', { product_slug: 'a', email: 'x' });
  // @ts-expect-error not in the registry
  capture('made_up');
}

export async function serverCaptureTypes() {
  await serverCapture('purchase_completed', { order_id: 'o', revenue_minor: 1, currency: 'USD', item_count: 1, provider: 'stripe' }, { eventId: 'evt_1' });
  // @ts-expect-error server captures need an eventId
  await serverCapture('purchase_completed', { order_id: 'o', revenue_minor: 1, currency: 'USD', item_count: 1, provider: 'stripe' });
}
