# @acme/entitlements

What the customer may use, and who decides. Client state here is **advisory only**: the backend enforces every premium feature (`requireEntitlement` on the API, a later PR). A bypassed gate in the app unlocks nothing.

| Entry | Holds |
| --- | --- |
| `@acme/entitlements` | `resolveEntitlementState(customerInfo, id)`, the server contract (`EntitlementCheck`, `parseEntitlementCheck`), `fetchServerEntitlement()`, `createEntitlementsStore()` |
| `@acme/entitlements/react` | `EntitlementsProvider`, `useEntitlement(id)`, `useMembership(selector)`, `PremiumGate` |
| `@acme/entitlements/provider` | `EntitlementsProvider` alone, for layouts. It holds only a slot; the store, zustand and the billing factory load with the first `useMembership`, `useEntitlement` or `PremiumGate`. The web mounts it in `app/(shell)/account/layout.tsx` only; a PremiumGate on another web route needs it in that route's layout. Native mounts it at the root. |

## States

`resolveEntitlementState` maps RevenueCat CustomerInfo to one of six states, the same union the server returns:

| State | Access | Meaning |
| --- | --- | --- |
| `active` | yes | Renewing, no billing problem (trials included) |
| `grace_period` | yes | Renewal failed; the store is retrying inside its grace period |
| `billing_issue` | no | Retry continues but access is paused (Play account hold, App Store retry after grace) |
| `cancelled_active_until` | yes | Auto-renew off; access until `expiresAt` |
| `expired` | no | Lapsed, retries exhausted, or **refunded** |
| `none` | no | Never had it |

RevenueCat has no REFUND event. A refund arrives at the server as `CANCELLATION` with `cancel_reason: CUSTOMER_SUPPORT` and revokes the entitlement, so the client sees `expired`; only the server knows it was a refund. A cached active snapshot whose expiry has passed reads as `expired`.

## Server first

`fetchServerEntitlement({ baseUrl, headers })` calls `GET /payload-api/entitlements/me`: the session cookie on the web (same origin, `credentials: 'include'`), `Authorization: Bearer …` on native from the `headers` callback. `401` is the signed-out state, not an error. A malformed body is rejected whole.

The store shows CustomerInfo only while the server has not answered (or is not wired yet, answers 404 because it is not deployed, or the customer is signed out). Purchase, restore and `presentPaywall` need a signed-in account (`appUserId` a string) and do nothing otherwise; `appUserId` is `undefined` until the first confirmed read, and only `null` logs RevenueCat out, after asking the SDK whether it is still identified. When both exist, the server wins. After a store purchase the phase is `confirming`, then `confirmed` once the server agrees, or `verifying` while the RevenueCat webhook has not reached the server yet. A failed refresh keeps the last good answer.

`EntitlementsProvider` takes no `fetchServer` until the endpoint is deployed; pass `() => fetchServerEntitlement({ baseUrl, headers })` then. No new environment variables: the base URL and auth headers come from the app.

## Events and errors

Optional provider callbacks; this package imports no analytics or error SDK.

- `onEvent(name, props)`: `paywall_viewed` (`placement`), `premium_feature_selected` (`feature`, `gated`) and `subscription_checkout_started` (`plan_id`, `store`, optional `placement`), in the names and shapes of the `@acme/analytics` registry ([events.ts](../analytics/src/core/events.ts)), so the app can pass them to `capture` unchanged. A checkout on a surface that sells nothing (headsets, no key) emits nothing. Client hints only: a subscription, and a restore, is counted from the RevenueCat webhook on the server (`subscription_restored` is server-only), never from these. [analytics-events.test.ts](src/analytics-events.test.ts) checks every emission against the registry. No app passes `onEvent` yet, so nothing reaches PostHog from here today.
- `onError(domain, error)`: `purchase.revenuecat` and `entitlements.sync`. The error is rebuilt as `billing <code>` with no cause, so no receipt, app user id, SDK payload or card detail leaves the package. 5xx, network failures and malformed bodies are errors; a 404 from the server check is not.
- `warn(message)`: development notes that are not errors, once per message (the 404 while the endpoint is not deployed).

## PremiumGate

```tsx
<PremiumGate entitlement="studio_plus" feature="lighting" onOpenPlans={() => router.push('/account/membership/plans')}
  locked={({ openPaywall }) => <LockedTool onPress={openPaywall} />}>
  <LightingSimulator />
</PremiumGate>
```

Renders the children with access, the `locked` state without it, and `openPaywall` presents RevenueCat's native paywall where there is one (iOS, Android) or calls `onOpenPlans` (web, headsets, or no paywall for the offering). Either way access follows the server's answer once it arrives.

Rules:

- Feature flags never feed an entitlement. A flag can hide a tool from everyone; it cannot grant one.
- Physical commerce never goes through `PremiumGate`: browsing, the bag, checkout, delivery and consultations are open to every customer.
