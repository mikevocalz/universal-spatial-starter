// What each registry event means and when it fires. Kept out of events.ts so
// the descriptions never ship in a client bundle; the Record type makes a
// missing description a type error. scripts/events-doc.ts renders
// docs/analytics/events.md from this file and the registry.
import type { EventCategory, EventName } from './events.ts';

export const CATEGORY_TITLES: Record<EventCategory, string> = {
  discovery: 'Discovery and engagement',
  commerce: 'Commerce',
  membership: 'Studio+ membership',
  spatial: 'Spatial experiences',
};

export const EVENT_DOCS: Record<EventName, { readonly description: string; readonly firedFrom: string }> = {
  showroom_viewed: { description: 'A showroom screen opened.', firedFrom: 'ShowroomScreen (packages/app), web and native' },
  collection_viewed: { description: 'A collection page opened.', firedFrom: 'Collection screen (planned: /collections/[slug])' },
  product_viewed: { description: 'A product detail page opened.', firedFrom: 'IndexProduct (web labs directions); product screen when it lands' },
  product_searched: { description: 'A catalog query returned its first page. The storefront records the number of visible results and does not send search text.', firedFrom: 'Search screen (packages/app), web and native' },
  product_variant_selected: { description: 'A material, size, finish or colour was picked on a product.', firedFrom: 'IndexProduct material picker' },
  wishlist_item_added: { description: 'A product was saved to the wishlist.', firedFrom: 'Wishlist (planned)' },
  product_3d_viewed: { description: 'A 3D view of a product or study object was opened.', firedFrom: 'ImmersiveScreen Orbit Lab' },
  ar_preview_started: { description: 'View in your room (AR placement) started.', firedFrom: 'AR placement (planned: /products/[slug]/ar)' },
  ar_preview_completed: { description: 'An AR preview ended, with how long it ran and whether a piece was placed.', firedFrom: 'AR placement (planned)' },
  cart_item_added: { description: 'A piece was added to the bag.', firedFrom: 'Bag (wired with the commerce PR)' },
  cart_item_removed: { description: 'A piece was removed from the bag.', firedFrom: 'Bag (wired with the commerce PR)' },
  checkout_started: { description: 'Checkout opened with the bag contents.', firedFrom: 'Checkout (planned)' },
  checkout_abandoned: { description: 'Checkout was left before payment, with the last step reached.', firedFrom: 'Checkout (planned)' },
  // Stripe's payment webhooks go to Medusa, not Payload (docs/adr/0015), so
  // these come from Medusa's order events once they are wired.
  purchase_completed: {
    description: 'An order was paid. Sent only by the server, from Medusa after its Stripe provider verified the payment; revenue in minor units.',
    firedFrom: 'Server: Medusa order events (not wired yet; ADR 0015)',
  },
  purchase_refunded: {
    description: 'An order was refunded in full or in part. Server only, from Medusa after its Stripe provider verified the refund.',
    firedFrom: 'Server: Medusa refund events (not wired yet; ADR 0015)',
  },
  room_project_created: { description: 'A room project was started.', firedFrom: 'Room planner (planned: /spaces/[id])' },
  room_project_saved: { description: 'A room project was saved.', firedFrom: 'Room planner (planned)' },
  room_design_exported: { description: 'A room design was exported or shared.', firedFrom: 'Room planner (planned)' },
  premium_feature_selected: { description: 'A Studio+ feature was tapped, with whether it was gated for this person.', firedFrom: 'Studio+ surfaces (planned)' },
  paywall_viewed: { description: 'The Studio+ paywall was shown, with its placement and presentation.', firedFrom: 'Paywall (billing PR)' },
  subscription_checkout_started: { description: 'The person started the Studio+ purchase in a store or on the web.', firedFrom: 'Paywall (billing PR)' },
  subscription_activated: { description: 'A Studio+ subscription became active. Server only, from a verified RevenueCat webhook.', firedFrom: 'Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016)' },
  subscription_renewed: { description: 'A Studio+ subscription renewed. Server only.', firedFrom: 'Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016)' },
  subscription_cancelled: { description: 'Auto-renew was turned off or the subscription was cancelled; a refund is reason refund. Server only.', firedFrom: 'Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016)' },
  subscription_expired: { description: 'A Studio+ subscription lapsed. Server only.', firedFrom: 'Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016)' },
  subscription_restored: { description: 'A purchase was restored to this account. Server only.', firedFrom: 'Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016)' },
  spatial_session_started: { description: 'A 3D, AR or VR session started.', firedFrom: 'ImmersiveScreen (Orbit Lab open)' },
  immersive_showroom_entered: { description: 'The headset entered the immersive space.', firedFrom: 'ImmersiveScreen (enterImmersive on Quest and PICO)' },
  room_preview_completed: { description: 'A room preview finished, with its length.', firedFrom: 'Room planner (planned)' },
  xr_presentation_started: { description: 'A designer started an XR presentation.', firedFrom: 'Consultations (planned)' },
  consultation_requested: { description: 'A design consultation was requested.', firedFrom: 'Consultations (planned)' },
  consultation_completed: { description: 'A design consultation ended.', firedFrom: 'Consultations (planned)' },
};
