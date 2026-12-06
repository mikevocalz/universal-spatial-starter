// The ATELIER event taxonomy (owner's spec, "PostHog"). Every event the apps
// send is declared here with its property schema and where it may originate.
// `source: 'server'` events come only from verified backend billing events
// (Stripe and RevenueCat webhooks): the client adapter refuses them at the
// type level (ClientEventName) and at runtime (controller.ts).
//
// Descriptions live in event-docs.ts so this file, which ships in every
// client bundle, stays small. docs/analytics/events.md is generated from both.
import { bool, freeText, int, oneOf, optional, str, type PropsOf, type Shape } from './schema.ts';

export type EventSource = 'client' | 'server';
export type EventCategory = 'discovery' | 'commerce' | 'membership' | 'spatial';

export interface EventDefinition {
  readonly category: EventCategory;
  readonly source: EventSource;
  readonly properties: Shape;
}

/** Longest search query kept; longer ones are dropped (docs/analytics/posthog.md, "Privacy"). */
export const SEARCH_QUERY_MAX = 64;

const slug = str(96);
const currency = str(3);
const store = oneOf(['app_store', 'play_store', 'web']);
const period = oneOf(['annual', 'monthly']);
const consultationType = oneOf(['video', 'in_store', 'xr']);

export const EVENTS = {
  // Discovery and engagement
  showroom_viewed: {
    category: 'discovery',
    source: 'client',
    properties: { showroom_slug: optional(slug), entry_point: optional(oneOf(['tab', 'link', 'search', 'deep_link'])) },
  },
  collection_viewed: {
    category: 'discovery',
    source: 'client',
    properties: { collection_slug: slug, item_count: optional(int()) },
  },
  product_viewed: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: slug, collection_slug: optional(slug), price_from_minor: optional(int()), currency: optional(currency) },
  },
  product_searched: {
    category: 'discovery',
    source: 'client',
    properties: { query: optional(freeText(SEARCH_QUERY_MAX)), result_count: int(), surface: optional(oneOf(['header', 'search_screen'])), filtered: optional(bool()), engine: optional(oneOf(['meilisearch', 'postgres'])) },
  },
  product_variant_selected: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: slug, variant_type: oneOf(['material', 'size', 'finish', 'color']), variant_id: slug },
  },
  wishlist_item_added: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: slug, variant_id: optional(slug) },
  },
  product_3d_viewed: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: optional(slug), renderer: oneOf(['viro', 'three', 'skia', 'native']), duration_ms: optional(int()) },
  },
  ar_preview_started: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: slug, ar_platform: optional(oneOf(['arkit', 'arcore', 'webxr', 'quest', 'pico'])) },
  },
  ar_preview_completed: {
    category: 'discovery',
    source: 'client',
    properties: { product_slug: slug, duration_ms: int(), placed: bool() },
  },

  // Commerce
  cart_item_added: {
    category: 'commerce',
    source: 'client',
    properties: { product_slug: slug, variant_id: optional(slug), quantity: int(1), price_minor: optional(int()), currency: optional(currency) },
  },
  cart_item_removed: {
    category: 'commerce',
    source: 'client',
    properties: { product_slug: slug, variant_id: optional(slug), quantity: int(1) },
  },
  checkout_started: {
    category: 'commerce',
    source: 'client',
    properties: { item_count: int(1), subtotal_minor: int(), currency },
  },
  checkout_abandoned: {
    category: 'commerce',
    source: 'client',
    properties: { item_count: int(1), subtotal_minor: optional(int()), currency: optional(currency), step: optional(oneOf(['shipping', 'payment', 'review'])) },
  },
  purchase_completed: {
    category: 'commerce',
    source: 'server',
    properties: {
      order_id: str(64),
      revenue_minor: int(),
      currency,
      item_count: int(1),
      provider: oneOf(['stripe']),
      discount_applied: optional(bool()),
    },
  },
  purchase_refunded: {
    category: 'commerce',
    source: 'server',
    properties: {
      order_id: str(64),
      refund_minor: int(),
      currency,
      provider: oneOf(['stripe']),
      full_refund: bool(),
    },
  },

  // Studio+ membership
  room_project_created: {
    category: 'membership',
    source: 'client',
    properties: { project_id: str(64), origin: optional(oneOf(['blank', 'template', 'scan', 'duplicate'])) },
  },
  room_project_saved: {
    category: 'membership',
    source: 'client',
    properties: { project_id: str(64), item_count: optional(int()) },
  },
  room_design_exported: {
    category: 'membership',
    source: 'client',
    properties: { project_id: str(64), format: oneOf(['pdf', 'png', 'usdz', 'glb', 'link']) },
  },
  premium_feature_selected: {
    category: 'membership',
    source: 'client',
    properties: { feature: str(64), gated: bool() },
  },
  paywall_viewed: {
    category: 'membership',
    source: 'client',
    properties: { placement: str(64), presentation: optional(str(64)) },
  },
  subscription_checkout_started: {
    category: 'membership',
    source: 'client',
    properties: { plan_id: str(64), store, placement: optional(str(64)) },
  },
  subscription_activated: {
    category: 'membership',
    source: 'server',
    properties: {
      plan_id: str(64),
      store,
      period,
      provider: oneOf(['revenuecat']),
      revenue_minor: optional(int()),
      currency: optional(currency),
      is_trial: optional(bool()),
    },
  },
  subscription_renewed: {
    category: 'membership',
    source: 'server',
    properties: { plan_id: str(64), store, period, provider: oneOf(['revenuecat']), revenue_minor: optional(int()), currency: optional(currency) },
  },
  subscription_cancelled: {
    category: 'membership',
    source: 'server',
    properties: {
      plan_id: str(64),
      store,
      provider: oneOf(['revenuecat']),
      reason: optional(oneOf(['customer', 'billing_error', 'refund', 'developer', 'other'])),
    },
  },
  subscription_expired: {
    category: 'membership',
    source: 'server',
    properties: {
      plan_id: str(64),
      store,
      provider: oneOf(['revenuecat']),
      reason: optional(oneOf(['customer', 'billing_error', 'refund', 'developer', 'other'])),
    },
  },
  subscription_restored: {
    category: 'membership',
    source: 'server',
    properties: { plan_id: str(64), store, provider: oneOf(['revenuecat']) },
  },

  // Spatial experiences
  spatial_session_started: {
    category: 'spatial',
    source: 'client',
    properties: { mode: oneOf(['orbit_lab', 'immersive', 'ar', 'vr']), device_class: optional(oneOf(['phone', 'tablet', 'foldable', 'headset', 'desktop'])) },
  },
  immersive_showroom_entered: {
    category: 'spatial',
    source: 'client',
    properties: { showroom_slug: optional(slug), headset: optional(oneOf(['quest', 'pico', 'vision_pro', 'android_xr', 'other'])) },
  },
  room_preview_completed: {
    category: 'spatial',
    source: 'client',
    properties: { project_id: optional(str(64)), duration_ms: int(), items_placed: optional(int()) },
  },
  xr_presentation_started: {
    category: 'spatial',
    source: 'client',
    properties: { presentation_id: str(64), audience: optional(oneOf(['solo', 'consultation'])) },
  },
  consultation_requested: {
    category: 'spatial',
    source: 'client',
    properties: { consultation_type: consultationType, entry_point: optional(str(64)) },
  },
  consultation_completed: {
    category: 'spatial',
    source: 'client',
    properties: { consultation_type: consultationType, duration_ms: optional(int()) },
  },
} as const satisfies Record<string, EventDefinition>;

type Registry = typeof EVENTS;
export type EventName = keyof Registry;
export type EventProperties<N extends EventName> = PropsOf<Registry[N]['properties']>;
/** Events the client may send. Server-only names are not assignable. */
export type ClientEventName = { [N in EventName]: Registry[N]['source'] extends 'client' ? N : never }[EventName];
/** Events that only verified backend billing handlers send. */
export type ServerEventName = Exclude<EventName, ClientEventName>;

/**
 * Arguments for a client capture: the property object is required when the
 * event has a required property, and may be left out otherwise.
 */
export type CaptureArgs<N extends EventName> = Record<never, never> extends EventProperties<N>
  ? [properties?: EventProperties<N>]
  : [properties: EventProperties<N>];

export const EVENT_NAMES = Object.keys(EVENTS) as EventName[];

export function isEventName(name: string): name is EventName {
  return Object.hasOwn(EVENTS, name);
}

export function eventSource(name: EventName): EventSource {
  return EVENTS[name].source;
}
