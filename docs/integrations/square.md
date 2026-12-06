# Square

Square connects a merchant's Square account to the starter. With it you can sell in person through a point of sale (Square Terminal, the browser card form, card readers and Tap to Pay), keep catalog, stock, orders and customers in step between Medusa and Square, and take box-office card payments for events.

Square is off by default. Without it, the store, online checkout (Stripe), accounts and the CMS all work, and every Square route answers 404.

**Live catalog import.** Each client connects its own Square merchant account. New Square products publish automatically in the mapped Medusa storefront. The merchant controls subsequent visibility in Medusa Admin. POS and outbound Square writes use the Sandbox integration.

## Connect a production merchant catalog

1. Set `SQUARE_ENABLED=true` and `SQUARE_ENVIRONMENT=production` on Payload, and `SQUARE_ENVIRONMENT=production` on Medusa. Use the Production application ID and secret from the client's Square developer application. Configure the HTTPS callback, token store, token bridge and signing secrets as described below, using the production application and production webhook keys.
2. Set `SQUARE_ALLOWED_SCOPES=MERCHANT_PROFILE_READ,ITEMS_READ`. In Square settings, authorize the merchant and grant catalog read access. Subscribe the Medusa webhook to `catalog.version.updated` and `oauth.authorization.revoked`.
3. Apply the Medusa migrations, connect the same merchant and organization in Medusa, and map the client's Square location to its Medusa stock location and storefront sales channel. Select Square as the catalog source. Configure the storefront with the Medusa backend URL and that channel's publishable key.
4. The scheduled worker imports on the next tick. Open Shop and verify one product and its variants. To hide a product, set it to Draft in Medusa Admin or change its sales-channel membership. Further Square price and title updates preserve these visibility choices.


## How it fits together

| Piece | Where it runs | What it does |
| --- | --- | --- |
| Merchant connection | Payload, as a Better Auth plugin (`packages/payload/src/auth/square`) | OAuth consent, the encrypted token store, renewal, disconnect, the revocation webhook |
| Square host | Payload (`packages/payload/src/square-host`) | Reads the settings, owns the `square_private` schema, serves the token routes to Medusa |
| Settings screen | Web, `/account/square` (`apps/web/app/(shell)/account/square`) and Payload admin, Integrations → Square | The owner connects, picks scopes, sees locations and health |
| Sync and point of sale | Medusa (`apps/medusa/src/modules/square-sync`, `apps/medusa/src/square-sync.ts`) | Catalog, inventory, order and customer sync; carts, checkouts, refunds, registers; the sync webhook |
| POS payment provider | Medusa (`apps/medusa/src/modules/square-pos-payment`) | Records a payment Square already took so Medusa can turn the cart into an order. It moves no money |
| Register app | Mobile, the `/pos` route (`packages/app/screens/pos`) and Medusa Admin, Point of Sale | Staff open a register, build a cart and take payment |
| Device layer | `@acme/square-pos` (`packages/square-pos`) and the Expo module `apps/mobile/modules/square-mobile-payments` | One `takePayment` call over Terminal, the Web Payments SDK and the Mobile Payments SDK |

Merchant tokens stay in Payload. Medusa asks Payload for a token per Square call through `POST /payload-api/square/access-token`, and for a 24-hour device token through `POST /payload-api/square/device-token`. [ADR 0020](../adr/0020-square-token-routes.md) records why, and the rules both routes follow.

## Status

Each row is a capability from `CAPABILITY_SCOPES` in `apps/medusa/src/square-sync.ts`, plus the merchant connection itself. "Square Sandbox" means the check ran against Square's Sandbox with real API calls. No physical Square Terminal, card reader or phone has been tested.

| Capability | Status | How it was verified |
| --- | --- | --- |
| Merchant connection (connect, renew, scope upgrade, disconnect, revocation webhook) | Built | Square Sandbox: the OAuth lifecycle run passed 15 of 15 checks |
| `catalog_read`, `catalog_sync` | Built | Square Sandbox: the Sandbox suite (`test:square-sandbox`) passed 5 of 5 with every call using the merchant's token from the access-token route; catalog export created objects in the Sandbox catalog and mapped them back |
| `inventory_read`, `inventory_sync` | Built | Square Sandbox: the same suite, including one outbox inventory adjustment sent once |
| `orders` | Built | Square Sandbox: a card sale produced one Medusa order with matching totals |
| `customers` | Built | Square Sandbox: real `customer.created`, `customer.updated` and `customer.deleted` webhooks applied |
| `webhooks` | Built | Square Sandbox: a subscription of 13 event types delivered 27 real signed events (catalog, inventory, order, payment, refund, customer), stored as 27 inbox rows and all applied; replays answered `duplicate: true`; unsigned requests got 401 |
| `payments_card` | Built | Square Sandbox: card sales with Square's test card nonces through the POS checkout |
| `payments_cash`, `split_tender`, `cash_drawer_shifts` | Built | Square Sandbox: a split card and cash sale paid with one PayOrder, with drawer counts |
| `payments_gift_card`, `gift_cards` | Built | Square Sandbox: a gift card tender with Square's test gift card nonce |
| `refunds` | Built | Square Sandbox: a partial refund |
| `register_sessions` | Built | Real Postgres; no Square call is involved |
| `payments_terminal` | Built, no hardware tested | Square Sandbox: checkouts against Square's Sandbox Terminal test devices. No physical Terminal tested |
| `payments_mobile_sdk` (readers, Tap to Pay) | Built, no hardware tested | Square Sandbox: the device-token mint passed 1 of 1 (a 24-hour token with exactly the three device scopes, the server's own token still valid afterwards). The iOS and Android modules compile. Square's Sandbox rejects physical readers, and no reader or phone has been tested |
| Box-office card payments (ticketing) | Built | Square Sandbox test: a card charged, read back and refunded; a declined card issues no ticket |

## Set up a Square Sandbox application

You need a Square developer account (https://developer.squareup.com/apps). In these steps, `<BETTER_AUTH_URL>` is your storefront origin, the same value as `BETTER_AUTH_URL`, and `<MEDUSA_URL>` is the public HTTPS origin of your Medusa server.

1. **Create the application** in the [Developer Console](https://developer.squareup.com/apps) and open its **Sandbox** tab. Copy the Sandbox application ID (it starts with `sandbox-sq0idb-`) into `SQUARE_APPLICATION_ID`.
2. **OAuth.** On the OAuth page, copy the Sandbox application secret into `SQUARE_APPLICATION_SECRET`. Set the redirect URL to `<BETTER_AUTH_URL>/payload-api/auth/square/callback` and put the same value in `SQUARE_REDIRECT_URI`. The host refuses a mismatch, character for character.
3. **Webhook subscription for Payload.** On the Webhooks page, add a subscription:
   - URL: `<BETTER_AUTH_URL>/payload-api/square/webhook`, also set as `SQUARE_WEBHOOK_NOTIFICATION_URL`.
   - Event: `oauth.authorization.revoked`.
   - Copy its signature key into `SQUARE_WEBHOOK_SIGNATURE_KEY` on Payload.
4. **Webhook subscription for Medusa's sync.** Add a second subscription:
   - URL: `<MEDUSA_URL>/hooks/square-sync`, also set as `SQUARE_SYNC_WEBHOOK_URL` on Medusa.
   - API version: `2026-11-18`, the version the starter's clients send.
   - Events: `catalog.version.updated`, `inventory.count.updated`, `order.created`, `order.updated`, `payment.created`, `payment.updated`, `refund.created`, `refund.updated`, `customer.created`, `customer.updated`, `customer.deleted` and `oauth.authorization.revoked`.
   - If you use Square Terminal, also add `terminal.checkout.created`, `terminal.checkout.updated`, `terminal.refund.created` and `terminal.refund.updated`. Without them a Terminal sale still settles, through the job that re-reads waiting checkouts.
   - Copy its signature key into `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY` on Medusa.
5. **Generate the server secrets** with `openssl rand -base64 32`, one value each for `SQUARE_REFRESH_SECRET`, `SQUARE_SERVICE_SECRET` and every key in `SQUARE_TOKEN_KEYS`. Each secret must differ from every other Square secret.

Square cannot deliver webhooks to `localhost`. For a local run, set `BETTER_AUTH_URL=http://localhost:3000` (Square allows an `http://localhost` redirect in Sandbox only) and point both subscriptions at an HTTPS tunnel that forwards the exact webhook paths.

### Database and first run

1. Run Payload's migrations: `pnpm --filter @acme/payload migrate`.
2. Create the Square schema as the database owner, never as the runtime role. Set `SQUARE_HOST_MIGRATION_DATABASE_URL` (an owner connection), `SQUARE_DATABASE_ROLE` and `SQUARE_HOST_MIGRATION_CONFIRM=apply`, then run `pnpm --filter @acme/payload migrate:square-host`. The script refuses an over-privileged runtime role and is safe to run again. Keep both migration variables out of the app's runtime environment.
3. Add the business organization and its owner's membership to `square_private.square_host_organization` and `square_private.square_host_membership`, using an existing Payload user id. The runtime role cannot write these tables.
4. Run Medusa's migrations: `pnpm --filter medusa db:migrate`. This creates the sync ledger and the POS tables.
5. Sign in as the owner, open `/account/square`, connect the Sandbox seller and tick the scopes for the capabilities you want (see [Scopes](#oauth-scopes)).
6. In Medusa Admin, open **Square sync**, connect the binding with the same organization and merchant, map locations, then choose who owns the catalog and stock.

## Environment variables

All Square variables are server-only. The host refuses to start Square if a secret setting also appears under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name. The values per environment come from the Square application you use for that environment; today that is always a Sandbox application.

### Payload (the web app)

| Variable | Required | Value |
| --- | --- | --- |
| `SQUARE_ENABLED` | Yes | `true` turns Square on. Anything else keeps every Square route at 404 |
| `SQUARE_ENVIRONMENT` | Yes | `sandbox` for POS or `production` for inbound catalog reads |
| `BETTER_AUTH_URL` | Yes | Your storefront origin: HTTPS with no path, or `http://localhost:<port>` in Sandbox |
| `SQUARE_APPLICATION_ID` | Yes | Sandbox application ID |
| `SQUARE_APPLICATION_SECRET` | Yes | Sandbox application secret |
| `SQUARE_REDIRECT_URI` | Yes | Exactly `<BETTER_AUTH_URL>/payload-api/auth/square/callback` |
| `SQUARE_WEBHOOK_NOTIFICATION_URL` | Yes | Exactly `<BETTER_AUTH_URL>/payload-api/square/webhook`, or the HTTPS tunnel URL with that path on a local run |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Yes | Signature key of the Payload subscription |
| `SQUARE_TOKEN_KEYS` | Yes | JSON object of key id to a base64 32-byte AES key, for example `{"k1":"<base64>"}` |
| `SQUARE_TOKEN_ACTIVE_KEY_ID` | Yes | The key id in `SQUARE_TOKEN_KEYS` used for new writes. Older keys stay readable, so you can rotate by adding a key and switching this id |
| `SQUARE_DATABASE_URL` | Yes | PostgreSQL URL whose user is `SQUARE_DATABASE_ROLE`, without an `options` parameter |
| `SQUARE_DATABASE_ROLE` | Yes | The restricted runtime role, for example `square_service` |
| `SQUARE_ALLOWED_SCOPES` | No | Comma-separated scopes the merchant may grant. `MERCHANT_PROFILE_READ` is always included. At most 50 |
| `SQUARE_REFRESH_SECRET` | Yes | At least 32 characters. Bearer for the renewal route and the operator health route |
| `SQUARE_SERVICE_SECRET` | No | At least 32 characters. Opens the access-token and device-token routes. Unset, both answer 404 and Medusa makes no Square call |

### Medusa

| Variable | Required | Value |
| --- | --- | --- |
| `SQUARE_ACCESS_TOKEN_URL` | For sync and POS | Exactly `https://<BETTER_AUTH_URL host>/payload-api/square/access-token`. The device-token URL is derived from it |
| `SQUARE_SERVICE_SECRET` | For sync and POS | The same value as on Payload. Must differ from `SQUARE_REFRESH_SECRET` and `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY` |
| `SQUARE_REFRESH_URL` | No | Exactly `https://<BETTER_AUTH_URL host>/payload-api/square/refresh-due`. Set with `SQUARE_REFRESH_SECRET` to run the hourly renewal job |
| `SQUARE_REFRESH_SECRET` | No | The same value as on Payload |
| `SQUARE_SYNC_WEBHOOK_URL` | For webhooks | The exact HTTPS URL of the Medusa subscription. Set both or neither; unset, `/hooks/square-sync` answers 404 |
| `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY` | For webhooks | Signature key of the Medusa subscription |
| `SQUARE_APPLICATION_ID` | No | Sandbox application ID, served to the browser card form. Only `sandbox-sq0idb-` ids are accepted |

### Mobile build (read at prebuild)

| Variable | Required | Value |
| --- | --- | --- |
| `SQUARE_APPLICATION_ID` | For readers and Tap to Pay | Sandbox application ID. Without it the Mobile Payments SDK does not start and both methods report `application_id_missing` |
| `SQUARE_TAP_TO_PAY_IPHONE` | No | `true` adds Apple's Tap to Pay entitlement. Set it only after Apple grants the entitlement to your team, or signing fails |

### Operator only

| Variable | Value |
| --- | --- |
| `SQUARE_HOST_MIGRATION_DATABASE_URL` | Owner connection for `migrate:square-host` |
| `SQUARE_HOST_MIGRATION_CONFIRM` | `apply` to let the migration run |

`.env.example` lists every variable above with comments. The staging and production templates do not yet list `SQUARE_SERVICE_SECRET`, `SQUARE_ACCESS_TOKEN_URL` or the sync webhook pair; copy them from `.env.example` when you deploy Square.

## OAuth scopes

The merchant grants scopes on `/account/square`. A scope can only be granted if it is in `SQUARE_ALLOWED_SCOPES`. Medusa turns each capability on or off from the scopes the merchant actually granted; `GET /admin/square-pos/capabilities` reports each one with its missing scopes.

| Capability | Scopes it needs |
| --- | --- |
| `catalog_read` | `ITEMS_READ` |
| `catalog_sync` | `ITEMS_READ`, `ITEMS_WRITE` |
| `inventory_read` | `INVENTORY_READ` |
| `inventory_sync` | `INVENTORY_READ`, `INVENTORY_WRITE` |
| `orders` | `ORDERS_READ`, `ORDERS_WRITE` |
| `payments_card`, `payments_cash`, `split_tender` | `ORDERS_WRITE`, `PAYMENTS_READ`, `PAYMENTS_WRITE` |
| `payments_terminal` | `ORDERS_WRITE`, `PAYMENTS_READ`, `PAYMENTS_WRITE`, `DEVICES_READ`, `DEVICE_CREDENTIAL_MANAGEMENT` |
| `payments_mobile_sdk` | `MERCHANT_PROFILE_READ`, `ORDERS_WRITE`, `PAYMENTS_READ`, `PAYMENTS_WRITE`, `PAYMENTS_WRITE_IN_PERSON` |
| `payments_gift_card` | `ORDERS_WRITE`, `PAYMENTS_READ`, `PAYMENTS_WRITE`, `GIFTCARDS_READ` |
| `refunds` | `PAYMENTS_READ`, `PAYMENTS_WRITE` |
| `cash_drawer_shifts` | `CASH_DRAWER_READ` |
| `customers` | `CUSTOMERS_READ` |
| `gift_cards` | `GIFTCARDS_READ` |
| `register_sessions`, `webhooks` | none; `webhooks` also needs the Medusa subscription configured |

Two ready-made lists, kept in `SQUARE_SYNC_SCOPES` and `SQUARE_POS_SCOPES` in `apps/medusa/src/modules/square-sync/api.ts`:

- **Sync:** `MERCHANT_PROFILE_READ,ITEMS_READ,ITEMS_WRITE,INVENTORY_READ,INVENTORY_WRITE,ORDERS_READ,PAYMENTS_READ,CUSTOMERS_READ`
- **Point of sale adds:** `ORDERS_WRITE,PAYMENTS_WRITE,GIFTCARDS_READ,DEVICES_READ,DEVICE_CREDENTIAL_MANAGEMENT,CASH_DRAWER_READ`
- **Readers and Tap to Pay add:** `PAYMENTS_WRITE_IN_PERSON`

Square sends inventory, order, payment, refund, customer and catalog webhooks only for merchants who granted the matching `*_READ` scope, so the sync needs `INVENTORY_READ` and `PAYMENTS_READ` even though it never reads those through the API. When you widen `SQUARE_ALLOWED_SCOPES`, an existing grant keeps its old scopes until the merchant reconnects.

## Point of sale

Staff sell from Medusa Admin (**Point of Sale**) or from the mobile app's Register screen (`/pos`). Each staff member has one POS role per organization:

- `manager`: every permission.
- `cashier`: sell, open and close the register, record cash movements.
- `viewer`: view reports.

A sale runs in this order: open a register session at a Square location, build a Medusa cart, take one or more tenders, then the server creates the Square order, pays it and reads it back. The sale counts as paid only after Square reports the order `COMPLETED` with exactly the expected payments. Medusa then completes the cart into one order through the POS payment provider. A declined part of a split tender cancels the approved parts, and a Medusa failure after Square took the money refunds it.

The routes are under `apps/medusa/src/api/admin/square-pos`, typed by `packages/commerce/square-pos/contract.ts`.

## Square Terminal

Pair a Terminal with `POST /admin/square-pos/devices/codes` (needs `manage_staff`); staff type the code on the device. A checkout with a `terminal` tender sends a Terminal checkout to that device. Terminal webhooks only tell Medusa to look again: it reads the checkout and the payment back from Square before settling anything. If a webhook is missed, the `process-square-sync` job re-reads checkouts still waiting after 30 seconds.

To test without hardware, use Square's Sandbox Terminal test device ids, listed in [Square in-person payments](../SQUARE-IN-PERSON-PAYMENTS.md#square-terminal).

## Mobile Payments SDK and device tokens

Card readers and Tap to Pay go through Square's Mobile Payments SDK, wrapped by the Expo module in `apps/mobile/modules/square-mobile-payments` and set up by `apps/mobile/plugins/withSquareMobilePayments.js`. The SDK signs in with an access token and a location id. The device never receives the merchant's full token or refresh token:

1. When a register opens, the app calls `POST /admin/square-pos/devices/mobile-credential`. Medusa answers only a `cashier` or `manager` at that location with a register session open.
2. Medusa calls `POST /payload-api/square/device-token`. Payload checks that the grant holds `MERCHANT_PROFILE_READ`, `PAYMENTS_WRITE` and `PAYMENTS_WRITE_IN_PERSON`, then asks Square for a short-lived token with only those three scopes. Square's token lasts 24 hours.
3. The app hands the token to the SDK and keeps it in memory only. Closing the register, signing out or reaching the expiry signs the SDK out.

Neither Medusa nor Payload caches, logs or stores the device token. Platform requirements (iOS and Android versions, Tap to Pay conditions, what the config plugin writes) are in [Square in-person payments](../SQUARE-IN-PERSON-PAYMENTS.md#mobile-payments-sdk-readers-and-tap-to-pay).

## Sync

Each binding (one organization and one Square merchant) has its own settings in Medusa Admin → **Square sync**:

- **Catalog owner:** `square` (import from Square), `medusa` (export to Square, needs `ITEMS_WRITE`) or `none`.
- **Inventory direction**, per location: `square_to_medusa`, `medusa_to_square` or `none`.
- Whether customers and orders are imported.

Incoming events land in a durable inbox: `/hooks/square-sync` checks the signature, stores one row per event id and answers 200. The `process-square-sync` job (every minute) applies them. Outgoing writes, such as a stock adjustment after an online sale, go through an outbox and are sent once under a key derived from the row. The admin page shows failed inbox and outbox rows with replay and retry, conflicts to resolve, reconciliation against Square and an audit log.

The `refresh-square-merchants` job (hourly, at minute 23) calls Payload's renewal route so merchant tokens renew before they expire.

## Box office

Event tickets can be paid at the box office with Square, either through a POS cart or on the tickets-only path, where staff take the card with the Web Payments SDK, the Mobile Payments SDK or a Terminal checkout. Tickets are issued only for a `COMPLETED` Square payment whose amount, currency, location and reference match the hold. The flow, capacity rules and refunds are in [Ticketing](../TICKETING.md).

## Check your setup

- **Organization health:** `/account/square` and Payload admin → Integrations → Square show the connection, granted versus allowed scopes, locations, token renewal and the last verified webhook delivery.
- **Operator health:** `GET /payload-api/square/health` with `Authorization: Bearer <SQUARE_REFRESH_SECRET>` reports each setting as present and valid, never its value.
- **Capabilities:** `GET /admin/square-pos/capabilities` lists every capability with `enabled`, `missing_scopes` and a reason.

## Tests

| Command | What it covers | Calls Square |
| --- | --- | --- |
| `pnpm --filter @acme/payload test:square` | Plugin, host, token routes, env checks; set `SQUARE_TEST_DATABASE_URL` for the Postgres suites | No |
| `pnpm --filter @acme/square-pos test` | `takePayment`, the capability gate, device adapters | No |
| `pnpm --filter mobile test` | Includes the Square config plugin | No |
| `pnpm --filter medusa test` | Sync and POS unit specs; with `DB_HOST` set, the Postgres suites | No |
| `pnpm --filter medusa test:square-sandbox` | Sales, split tenders, gift cards, refunds, catalog export, Terminal test devices. Reads Sandbox credentials from the macOS Keychain service `square-sandbox`. Add `SQUARE_ACCESS_TOKEN_URL`, `SQUARE_SANDBOX_ORGANIZATION_ID` and `SQUARE_SANDBOX_MERCHANT_ID` to use a real merchant grant from Payload | Yes, Sandbox |
| `node packages/payload/scripts/square-sandbox-lifecycle.mjs` | The full OAuth lifecycle against a running local Payload | Yes, Sandbox |

## Troubleshooting

| What you see | Cause | Fix |
| --- | --- | --- |
| Every Square route answers 404 | `SQUARE_ENABLED` is not `true` | Set it and restart |
| Square routes answer 503 | A setting is missing or invalid | Call the operator health route; it names the setting |
| "Square callback and webhook must match the fixed Better Auth host routes" | `SQUARE_REDIRECT_URI` or `SQUARE_WEBHOOK_NOTIFICATION_URL` differs from the fixed paths | Use the exact values from the table above, and the same redirect URL in the Developer Console |
| Square shows a redirect error during consent | The Developer Console redirect URL differs from `SQUARE_REDIRECT_URI` | Make them identical |
| A capability reports `missing_scopes` | The grant or `SQUARE_ALLOWED_SCOPES` lacks a scope | Add the scope to `SQUARE_ALLOWED_SCOPES` and have the merchant reconnect |
| Medusa reports `not_connected` | No active binding for the merchant, or Payload's grant is inactive or belongs to another merchant | Reconnect on `/account/square`, then reconnect the binding in Square sync |
| Medusa reports `missing_permission` | Payload answered 403: the grant lacks a scope the call needs, or names another merchant | Widen the grant (see the `missing_scopes` row) or reconnect the right merchant |
| Medusa reports `unavailable` | The access-token route is closed, unreachable or refused the bearer | Set the same `SQUARE_SERVICE_SECRET` on both sides and check `SQUARE_ACCESS_TOKEN_URL` |
| `/hooks/square-sync` answers 401 | The signature key or the URL Medusa signs with differs from the subscription | Copy the subscription's key again; `SQUARE_SYNC_WEBHOOK_URL` must match the subscription URL byte for byte |
| Webhooks never arrive | Square cannot reach the URL, or the merchant did not grant the matching `*_READ` scope | Use a public HTTPS URL or tunnel, and check the grant |
| `/hooks/square-sync` answers 503 | Only one of the two sync webhook variables is set, or the database is down | Set both, or fix the database; Square retries |
| Device token answers 409 `missing_permission` | The merchant has not granted `PAYMENTS_WRITE_IN_PERSON` | Add it to `SQUARE_ALLOWED_SCOPES` and reconnect |
| A reader shows `sandbox_has_no_physical_readers` | Square's Sandbox does not accept physical readers | Test with a Terminal test device instead |

For webhook delivery problems in general, see the [webhook failure runbook](../runbooks/webhook-failure.md).

## Turn it off

Set `SQUARE_ENABLED=false` on Payload and unset `SQUARE_ACCESS_TOKEN_URL`, `SQUARE_SERVICE_SECRET` and the sync webhook pair on Medusa. The Square routes answer 404, the jobs do nothing, and the rest of the store keeps working. Stored grants stay encrypted in `square_private`. To have Square revoke them, disconnect each merchant on `/account/square` before you turn Square off.

[Back to the docs index](../README.md)
