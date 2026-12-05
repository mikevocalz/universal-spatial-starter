# Analytics events

<!-- Generated from packages/analytics/src/core/events.ts and event-docs.ts.
     Edit those files, then run: pnpm --filter @acme/analytics docs:events -->

Every event the apps may send. The registry is an allowlist: an event that is not
listed here, or a property that is not listed for its event, is never sent.

- **client** events are sent by the web and native apps, after consent.
- **server** events are sent only by verified backend handlers (Stripe and RevenueCat
  webhooks) through `@acme/analytics/server`. They need an `eventId`, and the client
  refuses them in its types and at runtime.

Search queries are kept only up to 64 characters. Money is always in minor units
(cents) with an ISO 4217 `currency`. Every event also carries the super-properties
`app_env`, `app_platform`, `app_version` and `app_release`.

## Discovery and engagement

### `showroom_viewed`

Source: **client**. A showroom screen opened.

Fired from: ShowroomScreen (packages/app), web and native.

| Property | Required | Type |
| --- | --- | --- |
| `showroom_slug` | no | string, at most 96 characters |
| `entry_point` | no | `tab`, `link`, `search`, `deep_link` |

### `collection_viewed`

Source: **client**. A collection page opened.

Fired from: Collection screen (planned: /collections/[slug]).

| Property | Required | Type |
| --- | --- | --- |
| `collection_slug` | yes | string, at most 96 characters |
| `item_count` | no | whole number, 0 or more |

### `product_viewed`

Source: **client**. A product detail page opened.

Fired from: IndexProduct (web labs directions); product screen when it lands.

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `collection_slug` | no | string, at most 96 characters |
| `price_from_minor` | no | whole number, 0 or more |
| `currency` | no | string, at most 3 characters |

### `product_searched`

Source: **client**. A catalog query returned its first page. The storefront records the number of visible results and does not send search text.

Fired from: Search screen (packages/app), web and native.

| Property | Required | Type |
| --- | --- | --- |
| `query` | no | free text, at most 64 characters |
| `result_count` | yes | whole number, 0 or more |
| `surface` | no | `header`, `search_screen` |
| `filtered` | no | boolean |
| `engine` | no | `meilisearch`, `postgres` |

### `product_variant_selected`

Source: **client**. A material, size, finish or colour was picked on a product.

Fired from: IndexProduct material picker.

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `variant_type` | yes | `material`, `size`, `finish`, `color` |
| `variant_id` | yes | string, at most 96 characters |

### `wishlist_item_added`

Source: **client**. A product was saved to the wishlist.

Fired from: Wishlist (planned).

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `variant_id` | no | string, at most 96 characters |

### `product_3d_viewed`

Source: **client**. A 3D view of a product or study object was opened.

Fired from: ImmersiveScreen Orbit Lab.

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | no | string, at most 96 characters |
| `renderer` | yes | `viro`, `three`, `skia`, `native` |
| `duration_ms` | no | whole number, 0 or more |

### `ar_preview_started`

Source: **client**. View in your room (AR placement) started.

Fired from: AR placement (planned: /products/[slug]/ar).

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `ar_platform` | no | `arkit`, `arcore`, `webxr`, `quest`, `pico` |

### `ar_preview_completed`

Source: **client**. An AR preview ended, with how long it ran and whether a piece was placed.

Fired from: AR placement (planned).

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `duration_ms` | yes | whole number, 0 or more |
| `placed` | yes | boolean |

## Commerce

### `cart_item_added`

Source: **client**. A piece was added to the bag.

Fired from: Bag (wired with the commerce PR).

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `variant_id` | no | string, at most 96 characters |
| `quantity` | yes | whole number, 1 or more |
| `price_minor` | no | whole number, 0 or more |
| `currency` | no | string, at most 3 characters |

### `cart_item_removed`

Source: **client**. A piece was removed from the bag.

Fired from: Bag (wired with the commerce PR).

| Property | Required | Type |
| --- | --- | --- |
| `product_slug` | yes | string, at most 96 characters |
| `variant_id` | no | string, at most 96 characters |
| `quantity` | yes | whole number, 1 or more |

### `checkout_started`

Source: **client**. Checkout opened with the bag contents.

Fired from: Checkout (planned).

| Property | Required | Type |
| --- | --- | --- |
| `item_count` | yes | whole number, 1 or more |
| `subtotal_minor` | yes | whole number, 0 or more |
| `currency` | yes | string, at most 3 characters |

### `checkout_abandoned`

Source: **client**. Checkout was left before payment, with the last step reached.

Fired from: Checkout (planned).

| Property | Required | Type |
| --- | --- | --- |
| `item_count` | yes | whole number, 1 or more |
| `subtotal_minor` | no | whole number, 0 or more |
| `currency` | no | string, at most 3 characters |
| `step` | no | `shipping`, `payment`, `review` |

### `purchase_completed`

Source: **server**. An order was paid. Sent only by the server, from Medusa after its Stripe provider verified the payment; revenue in minor units.

Fired from: Server: Medusa order events (not wired yet; ADR 0015).

| Property | Required | Type |
| --- | --- | --- |
| `order_id` | yes | string, at most 64 characters |
| `revenue_minor` | yes | whole number, 0 or more |
| `currency` | yes | string, at most 3 characters |
| `item_count` | yes | whole number, 1 or more |
| `provider` | yes | `stripe` |
| `discount_applied` | no | boolean |

### `purchase_refunded`

Source: **server**. An order was refunded in full or in part. Server only, from Medusa after its Stripe provider verified the refund.

Fired from: Server: Medusa refund events (not wired yet; ADR 0015).

| Property | Required | Type |
| --- | --- | --- |
| `order_id` | yes | string, at most 64 characters |
| `refund_minor` | yes | whole number, 0 or more |
| `currency` | yes | string, at most 3 characters |
| `provider` | yes | `stripe` |
| `full_refund` | yes | boolean |

## Studio+ membership

### `room_project_created`

Source: **client**. A room project was started.

Fired from: Room planner (planned: /spaces/[id]).

| Property | Required | Type |
| --- | --- | --- |
| `project_id` | yes | string, at most 64 characters |
| `origin` | no | `blank`, `template`, `scan`, `duplicate` |

### `room_project_saved`

Source: **client**. A room project was saved.

Fired from: Room planner (planned).

| Property | Required | Type |
| --- | --- | --- |
| `project_id` | yes | string, at most 64 characters |
| `item_count` | no | whole number, 0 or more |

### `room_design_exported`

Source: **client**. A room design was exported or shared.

Fired from: Room planner (planned).

| Property | Required | Type |
| --- | --- | --- |
| `project_id` | yes | string, at most 64 characters |
| `format` | yes | `pdf`, `png`, `usdz`, `glb`, `link` |

### `premium_feature_selected`

Source: **client**. A Studio+ feature was tapped, with whether it was gated for this person.

Fired from: Studio+ surfaces (planned).

| Property | Required | Type |
| --- | --- | --- |
| `feature` | yes | string, at most 64 characters |
| `gated` | yes | boolean |

### `paywall_viewed`

Source: **client**. The Studio+ paywall was shown, with its placement and presentation.

Fired from: Paywall (billing PR).

| Property | Required | Type |
| --- | --- | --- |
| `placement` | yes | string, at most 64 characters |
| `presentation` | no | string, at most 64 characters |

### `subscription_checkout_started`

Source: **client**. The person started the Studio+ purchase in a store or on the web.

Fired from: Paywall (billing PR).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `placement` | no | string, at most 64 characters |

### `subscription_activated`

Source: **server**. A Studio+ subscription became active. Server only, from a verified RevenueCat webhook.

Fired from: Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `period` | yes | `annual`, `monthly` |
| `provider` | yes | `revenuecat` |
| `revenue_minor` | no | whole number, 0 or more |
| `currency` | no | string, at most 3 characters |
| `is_trial` | no | boolean |

### `subscription_renewed`

Source: **server**. A Studio+ subscription renewed. Server only.

Fired from: Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `period` | yes | `annual`, `monthly` |
| `provider` | yes | `revenuecat` |
| `revenue_minor` | no | whole number, 0 or more |
| `currency` | no | string, at most 3 characters |

### `subscription_cancelled`

Source: **server**. Auto-renew was turned off or the subscription was cancelled; a refund is reason refund. Server only.

Fired from: Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `provider` | yes | `revenuecat` |
| `reason` | no | `customer`, `billing_error`, `refund`, `developer`, `other` |

### `subscription_expired`

Source: **server**. A Studio+ subscription lapsed. Server only.

Fired from: Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `provider` | yes | `revenuecat` |
| `reason` | no | `customer`, `billing_error`, `refund`, `developer`, `other` |

### `subscription_restored`

Source: **server**. A purchase was restored to this account. Server only.

Fired from: Server: Payload RevenueCat webhook, onServerEvent (not wired to PostHog yet; ADR 0016).

| Property | Required | Type |
| --- | --- | --- |
| `plan_id` | yes | string, at most 64 characters |
| `store` | yes | `app_store`, `play_store`, `web` |
| `provider` | yes | `revenuecat` |

## Spatial experiences

### `spatial_session_started`

Source: **client**. A 3D, AR or VR session started.

Fired from: ImmersiveScreen (Orbit Lab open).

| Property | Required | Type |
| --- | --- | --- |
| `mode` | yes | `orbit_lab`, `immersive`, `ar`, `vr` |
| `device_class` | no | `phone`, `tablet`, `foldable`, `headset`, `desktop` |

### `immersive_showroom_entered`

Source: **client**. The headset entered the immersive space.

Fired from: ImmersiveScreen (enterImmersive on Quest and PICO).

| Property | Required | Type |
| --- | --- | --- |
| `showroom_slug` | no | string, at most 96 characters |
| `headset` | no | `quest`, `pico`, `vision_pro`, `android_xr`, `other` |

### `room_preview_completed`

Source: **client**. A room preview finished, with its length.

Fired from: Room planner (planned).

| Property | Required | Type |
| --- | --- | --- |
| `project_id` | no | string, at most 64 characters |
| `duration_ms` | yes | whole number, 0 or more |
| `items_placed` | no | whole number, 0 or more |

### `xr_presentation_started`

Source: **client**. A designer started an XR presentation.

Fired from: Consultations (planned).

| Property | Required | Type |
| --- | --- | --- |
| `presentation_id` | yes | string, at most 64 characters |
| `audience` | no | `solo`, `consultation` |

### `consultation_requested`

Source: **client**. A design consultation was requested.

Fired from: Consultations (planned).

| Property | Required | Type |
| --- | --- | --- |
| `consultation_type` | yes | `video`, `in_store`, `xr` |
| `entry_point` | no | string, at most 64 characters |

### `consultation_completed`

Source: **client**. A design consultation ended.

Fired from: Consultations (planned).

| Property | Required | Type |
| --- | --- | --- |
| `consultation_type` | yes | `video`, `in_store`, `xr` |
| `duration_ms` | no | whole number, 0 or more |
