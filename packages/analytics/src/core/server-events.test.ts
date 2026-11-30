import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENT_NAMES, EVENTS } from './events.ts';
import { SERVER_ONLY_EVENTS } from './server-events.ts';

test('the client-side server-only list equals the registry', () => {
  const fromRegistry = EVENT_NAMES.filter((name) => EVENTS[name].source === 'server').sort();
  assert.deepEqual([...SERVER_ONLY_EVENTS].sort(), fromRegistry);
});

test('purchases, refunds and every subscription lifecycle event are server-only', () => {
  const required = ['purchase_completed', 'purchase_refunded', 'subscription_activated', 'subscription_renewed', 'subscription_cancelled', 'subscription_expired', 'subscription_restored'];
  for (const name of required) assert.ok((SERVER_ONLY_EVENTS as readonly string[]).includes(name), name);
});

test('every spec event is registered', () => {
  const spec = [
    'showroom_viewed', 'collection_viewed', 'product_viewed', 'product_searched', 'product_variant_selected', 'wishlist_item_added',
    'product_3d_viewed', 'ar_preview_started', 'ar_preview_completed', 'cart_item_added', 'cart_item_removed', 'checkout_started',
    'checkout_abandoned', 'purchase_completed', 'purchase_refunded', 'room_project_created', 'room_project_saved', 'room_design_exported',
    'premium_feature_selected', 'paywall_viewed', 'subscription_checkout_started', 'subscription_activated', 'subscription_renewed',
    'subscription_cancelled', 'subscription_expired', 'subscription_restored', 'spatial_session_started', 'immersive_showroom_entered',
    'room_preview_completed', 'xr_presentation_started', 'consultation_requested', 'consultation_completed',
  ];
  assert.deepEqual([...EVENT_NAMES].sort(), [...spec].sort());
});
