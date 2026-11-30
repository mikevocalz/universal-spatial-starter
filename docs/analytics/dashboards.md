# Analytics dashboards

Ten PostHog dashboards, defined as JSON in
[`packages/analytics/dashboards/`](../../packages/analytics/dashboards). Each tile is a
PostHog insight query (`InsightVizNode` over a `TrendsQuery`, `FunnelsQuery` or
`RetentionQuery`). The definitions are the source of truth: edit the JSON, not
the dashboard in PostHog, and rerun provisioning for new dashboards.

A test checks that every tile charts only events from the
[event registry](events.md) or events the PostHog SDKs send themselves
(`$pageview`, `$screen`, `$feature_flag_called`, `Application Installed`), that
every breakdown and filter uses a property those events carry, and that every
sum, average or median is over a whole-number property.

Revenue tiles read server-verified `purchase_*` and `subscription_*` events.
Amounts are minor units of the event's `currency`; read them per currency.

**Trust.** Those tiles (on Executive overview, Shopping and checkout, Revenue
and AOV, Studio+ conversion, Subscription retention and Customer retention)
are trustworthy only when the backend sends with `POSTHOG_SERVER_KEY` to a
separate PostHog project. On the shared public key, which ships in the web
bundle, anyone can send look-alike events into the project. Each such tile's
description says so, and the checker refuses one that doesn't. Provision
these dashboards in the server project; funnels that join app events with
server events can't span two projects and are indicative only. See
[packages/analytics/README.md](../../packages/analytics/README.md#server-key).
Tiles over events that no screen sends yet (commerce, Studio+, rooms) stay
empty until those screens and the billing PR land.

## Provisioning

`packages/analytics/scripts/provision-dashboards.ts` creates the dashboards through
the [dashboards API](https://posthog.com/docs/api/dashboards) and their tiles through
the [insights API](https://posthog.com/docs/api/insights). It has not been run
against any PostHog account.

```sh
# Dry run: validates the definitions and prints the plan. Sends nothing.
pnpm --filter @acme/analytics dashboards:provision

# Create the dashboards that do not exist yet.
POSTHOG_PERSONAL_API_KEY=phx_... \
POSTHOG_PROJECT_ID=12345 \
POSTHOG_API_HOST=https://us.posthog.com \
  pnpm --filter @acme/analytics dashboards:provision --apply
```

- The key is a [personal API key](https://posthog.com/docs/api#authentication)
  with the `dashboard:read`, `dashboard:write` and `insight:write` scopes, limited to the one project.
  Keep it in your shell or a secret store, never in an app env file.
- `POSTHOG_API_HOST` is the app host (`https://us.posthog.com` or
  `https://eu.posthog.com`), not the `i.` ingestion host.
- A dashboard whose name already exists is skipped. The script never edits or
  deletes anything, so rerunning it is safe. To change an existing dashboard,
  edit it in PostHog or delete it and rerun.

## Executive overview

The handful of numbers the business is run on: active people, revenue, orders, Studio+ starts and the shopping funnel.

`01-executive-overview.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Weekly active people | Trends | Distinct people with any event, per week. |
| Revenue (minor units) | Trends | Sum of revenue_minor on server-verified purchase_completed. Break down by currency before adding across currencies. |
| Orders | Trends | Server-verified purchase_completed events. |
| Studio+ activations | Trends | Server-verified subscription_activated, trials included. |
| Product to purchase | Funnels | Product view, bag add, checkout, paid order, within 14 days. |
| Spatial sessions | Trends | People starting a 3D, AR or immersive session. |

## Acquisition

Where new visitors come from, from the campaign parameters captured on the landing page view.

`02-acquisition.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Landing page views by utm_source | Trends | Web page views that carried campaign parameters, by source. |
| Landing page views by utm_campaign | Trends | The same, by campaign. |
| Visitors by referring domain | Trends | Web visitors by the referring site PostHog records. |
| App installs | Trends | First launches on iOS and Android (posthog-react-native app lifecycle event). |
| Landing to product view by source | Funnels | Share of visitors who view a product within 7 days, by utm_source. |

## Engagement

How much people use the app: active people, the screens and pages they open, and the discovery actions they take.

`03-engagement.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Daily, weekly and monthly active people | Trends | Distinct people with any event. |
| Top native screens | Trends | expo-router screen views by route name. |
| Top web pages | Trends | App Router page views by path. |
| Discovery actions | Trends | Showroom and product views, searches and wishlist saves. |
| Variant picks by type | Trends | Material, size, finish and colour choices on products. |

## Shopping and checkout conversion

From product view to paid order, and where people drop out of checkout.

`04-shopping-checkout.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Product to paid order | Funnels | Ordered funnel within 14 days. The last step is the server-verified order. |
| Search to bag | Funnels | Searches that lead to a product view and a bag add within a day. |
| Checkout abandonment by step | Trends | checkout_abandoned by the last step reached. |
| Bag adds and removals | Trends | cart_item_added against cart_item_removed. |
| AR preview to bag | Funnels | People who place a piece in their room and then add it to the bag. |

## Revenue and average order value

Server-verified revenue, orders, refunds and order value. Amounts are minor units of the order currency.

`05-revenue-aov.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Revenue by currency | Trends | Sum of revenue_minor, per currency. |
| Average order value | Trends | Revenue divided by orders (A / B), minor units. Read per currency. |
| Median order value | Trends | Median revenue_minor per order. |
| Refunds | Trends | Sum of refund_minor on purchase_refunded. |
| Items per order | Trends | Average item_count on purchase_completed. |

## Studio+ subscription conversion

From paywall to an active Studio+ membership, by placement and store.

`06-studio-plus-conversion.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Paywall to activation | Funnels | Paywall view, subscription checkout, server-verified activation, within 7 days. |
| Paywall views by placement | Trends | Where people meet the paywall. |
| Activations by store | Trends | App Store, Google Play and web activations. |
| Activations by period | Trends | Annual against monthly plans. |
| Premium features chosen | Trends | premium_feature_selected by feature. |

## Subscription retention and churn

Renewals, cancellations and expiries, and how long Studio+ members stay.

`07-subscription-retention.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Renewals, cancellations and expiries | Trends | Server-verified lifecycle events per week. |
| Renewal retention | Retention | Members activated in a month who renew in later months. |
| Cancellations by reason | Trends | subscription_cancelled by reason. |
| Expiries by reason | Trends | subscription_expired by reason, billing errors included. |
| Renewal revenue | Trends | Sum of revenue_minor on subscription_renewed, by currency. |

## Spatial and XR engagement

Use of the 3D viewers, AR placement, immersive showrooms and XR presentations.

`08-spatial-xr.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Spatial sessions by mode | Trends | Orbit Lab, immersive, AR and VR sessions. |
| 3D views by renderer | Trends | product_3d_viewed by renderer. |
| AR preview completion | Funnels | AR previews started and completed within a day. |
| Immersive showroom entries by headset | Trends | immersive_showroom_entered by headset. |
| Room previews and XR presentations | Trends | room_preview_completed and xr_presentation_started. |
| Median 3D view time | Trends | Median duration_ms on product_3d_viewed. |

## Customer retention

Whether people come back: to the app, to buy again and to their room projects.

`09-customer-retention.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Weekly return | Retention | People seen in a week who come back in later weeks. |
| Weekly return (native) | Retention | The same for app screen views. |
| Repeat purchase | Retention | Customers whose first order is followed by another, by month. |
| Room project return | Retention | People who create a room project and save it again in later weeks. |

## Experiment performance

Exposure to each experiment and a conversion read by variant. Significance lives in PostHog Experiments; these tiles are a quick look.

`10-experiment-performance.json`

| Tile | Insight | What it shows |
| --- | --- | --- |
| Product recommendation layout: exposure by variant | Trends | People exposed to product_recommendation_layout, by variant ($feature_flag_called). |
| Homepage hero design: exposure by variant | Trends | People exposed to homepage_hero_design, by variant ($feature_flag_called). |
| Studio+ paywall presentation: exposure by variant | Trends | People exposed to studio_plus_paywall_presentation, by variant ($feature_flag_called). |
| Onboarding experience: exposure by variant | Trends | People exposed to onboarding_experience, by variant ($feature_flag_called). |
| Product detail layout: exposure by variant | Trends | People exposed to product_detail_layout, by variant ($feature_flag_called). |
| Room planner discovery: exposure by variant | Trends | People exposed to room_planner_discovery, by variant ($feature_flag_called). |
| Product detail layout: product to bag by variant | Funnels | Product view to bag add within a day, by the variant registered on the events. |
| Studio+ paywall presentation: paywall to checkout by variant | Funnels | Paywall view to subscription checkout within a day, by variant. |
