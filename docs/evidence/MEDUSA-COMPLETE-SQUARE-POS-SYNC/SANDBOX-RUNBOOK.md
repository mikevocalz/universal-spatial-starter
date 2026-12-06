# Runbook: the real Square Sandbox run on `starter-square-sandbox`

This is the checklist for running the Square sync and point of sale with a real
merchant OAuth grant. Tokens stay in Payload, and Medusa gets them through
Payload's token route. Nobody has done this run yet. Every step below is an
operator step. This pull request does not deploy anything, call a provider or
change a Vercel setting.

The Vercel project `starter-square-sandbox` hosts the web app, Payload and the
Square host (Better Auth origin `https://starter-square-sandbox.vercel.app`).
Its preview environment variables are a Sandbox-only setup with no production
credentials. Medusa is not part of that project. It needs its own HTTPS origin
that Square can reach. Earlier webhook runs used a local Medusa behind a tunnel.
Choosing that origin is an owner decision, written `<medusa-origin>` below.

## 1. What `starter-square-sandbox` is missing

**The three Square values** (from the Square Developer Console, Sandbox tab of
the application):

| Variable | Where it comes from |
| --- | --- |
| `SQUARE_APPLICATION_ID` | Sandbox application ID (`sandbox-sq0idb-…`) |
| `SQUARE_APPLICATION_SECRET` | Sandbox application secret (OAuth page) |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Signature key of the Payload host's webhook subscription (section 3, subscription A) |

**Other settings this run needs:**

| Variable | Value |
| --- | --- |
| `SQUARE_SERVICE_SECRET` | New random value, at least 32 characters. It must not be any existing secret: the host refuses one equal to `SQUARE_REFRESH_SECRET`, the webhook key or the OAuth secret, and Medusa refuses one equal to its refresh secret or sync webhook key. Set the same value on Medusa. |
| `SQUARE_ALLOWED_SCOPES` | Widen from `MERCHANT_PROFILE_READ,ITEMS_READ` to the sync list, plus the point-of-sale list if the run covers the register (section 2). |
| `SQUARE_ENABLED` | `true` for the run. While it is `false`, every Square route answers 404. |

**Origin check.** The variables are set for Preview only, and the project has no
deployments yet. `BETTER_AUTH_URL`, `SQUARE_REDIRECT_URI` and
`SQUARE_WEBHOOK_NOTIFICATION_URL` name `starter-square-sandbox.vercel.app`, and
the host refuses requests unless those match exactly
(`packages/payload/src/square-host/env.ts`). That hostname must therefore serve
the deployment that has these variables. Either point it at the preview
deployment or give the isolated project the same values for Production. That is
an owner decision.

## 2. Scopes

The scope lists live in `SQUARE_SYNC_SCOPES` and `SQUARE_POS_SCOPES` in
`apps/medusa/src/modules/square-sync/api.ts`. A unit test keeps them equal to
the scopes the Square client asks for and to this page.

- **Sync:**
  `MERCHANT_PROFILE_READ,ITEMS_READ,ITEMS_WRITE,INVENTORY_READ,INVENTORY_WRITE,ORDERS_READ,PAYMENTS_READ,CUSTOMERS_READ`
- **The point of sale adds:**
  `ORDERS_WRITE,PAYMENTS_WRITE,GIFTCARDS_READ,DEVICES_READ,DEVICE_CREDENTIAL_MANAGEMENT,CASH_DRAWER_READ`

Notes on the lists:

- `ITEMS_WRITE` is used only when the binding's catalog source is Medusa (catalog export).
- `INVENTORY_READ` and `PAYMENTS_READ` are needed even though the sync never reads inventory or payments through the API. Square sends `inventory.count.updated`, `payment.*` and `refund.*` webhooks only to merchants who granted those scopes. `ORDERS_READ`, `CUSTOMERS_READ` and `ITEMS_READ` gate the order, customer and catalog webhooks the same way.
- Listing Terminal device codes needs `DEVICE_CREDENTIAL_MANAGEMENT`, not `DEVICES_READ`. Pass 2 asked for the wrong one. The earlier Sandbox suite used the seller's personal token, which carries every scope, so it never noticed.
- The merchant ticks these scopes on `/account/square` when connecting. A grant made before the host's list widened keeps its old scopes until the merchant reconnects.

Sources:

- [OAuth permissions](https://developer.squareup.com/docs/oauth-api/square-permissions)
- [ListDeviceCodes](https://developer.squareup.com/reference/square/devices-api/list-device-codes)
- [inventory.count.updated](https://developer.squareup.com/reference/square/inventory-api/webhooks/inventory.count.updated)
- [order.updated](https://developer.squareup.com/reference/square/orders-api/webhooks/order.updated)
- [payment.updated](https://developer.squareup.com/reference/square/payments-api/webhooks/payment.updated)
- [refund.updated](https://developer.squareup.com/reference/square/refunds-api/webhooks/refund.updated)
- [customer.updated](https://developer.squareup.com/reference/square/customers-api/webhooks/customer.updated)
- [catalog.version.updated](https://developer.squareup.com/reference/square/catalog-api/webhooks/catalog.version.updated)

## 3. Square Developer Console (Sandbox)

- **OAuth redirect URL:** `https://starter-square-sandbox.vercel.app/payload-api/auth/square/callback`, which equals `SQUARE_REDIRECT_URI`.
- **Subscription A (Payload host, may already exist):**
  - URL: `https://starter-square-sandbox.vercel.app/payload-api/square/webhook`.
  - Event: `oauth.authorization.revoked`.
  - Its signature key becomes the host's `SQUARE_WEBHOOK_SIGNATURE_KEY`.
- **Subscription B (Medusa sync, the second subscription):**
  - URL: `https://<medusa-origin>/hooks/square-sync`, byte for byte the same as Medusa's `SQUARE_SYNC_WEBHOOK_URL`.
  - API version: `2026-11-18`, the version the client pins.
  - Its signature key becomes Medusa's `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY`.
  - Events:
    - `catalog.version.updated`
    - `inventory.count.updated`
    - `order.created`, `order.updated`
    - `payment.created`, `payment.updated`
    - `refund.created`, `refund.updated`
    - `customer.created`, `customer.updated`, `customer.deleted`
    - `oauth.authorization.revoked`
  - Optional: `terminal.checkout.updated` and `terminal.refund.updated`. They are stored but not applied yet; the point of sale reads Terminal checkouts back from Square.

  See [Validate webhook signatures](https://developer.squareup.com/docs/webhooks/step3validate).

## 4. Migrations and provisioning (operator, Sandbox databases only)

1. **Payload migrations:** `pnpm --filter @acme/payload migrate` against `DATABASE_URL`.
2. **Square host schema:**
   - Run `pnpm --filter @acme/payload migrate:square-host` as the migration owner, never the runtime role.
   - Set `SQUARE_HOST_MIGRATION_DATABASE_URL` (owner connection), `SQUARE_DATABASE_ROLE=square_service` and `SQUARE_HOST_MIGRATION_CONFIRM=apply`.
   - The script refuses an over-privileged runtime role and is safe to run again.
   - Don't put the migration variables in the app's runtime environment. See `internal/docs/evidence/SQUARE-AUTH/HOST.md`.
3. **Business organization:** add one organization and the owner's membership in `square_private.square_host_organization` and `square_private.square_host_membership`, using an existing Payload user id. The runtime role cannot write these tables.
4. **Medusa:** run `pnpm --filter medusa db:migrate` against Medusa's own database. This applies the `squareSync` tables and the POS tables.

## 5. Medusa settings

| Variable | Value |
| --- | --- |
| `SQUARE_ACCESS_TOKEN_URL` | `https://starter-square-sandbox.vercel.app/payload-api/square/access-token` |
| `SQUARE_SERVICE_SECRET` | the same value as on the host |
| `SQUARE_REFRESH_URL` / `SQUARE_REFRESH_SECRET` | `https://starter-square-sandbox.vercel.app/payload-api/square/refresh-due` and the host's refresh secret (hourly renewal) |
| `SQUARE_SYNC_WEBHOOK_URL` / `SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY` | subscription B |
| `SQUARE_APPLICATION_ID` | optional; only for the Web Payments card form |

## 6. Run order and what to check

1. **Token route closed.** With `SQUARE_SERVICE_SECRET` unset on the host, `POST /payload-api/square/access-token` answers 404. With it set and a wrong bearer, it answers 401. A bearer that reuses the refresh secret also gets 401.
2. **Connect.** The owner signs in, connects the Sandbox seller on `/account/square` and ticks the scopes from section 2. Status then shows the granted scopes.
3. **Binding in Medusa.**
   - Connect the binding with the same organization id and merchant id.
   - `GET /admin/square-pos/capabilities` should list every capability as enabled.
   - If a capability shows `missing_scopes`, the grant or `SQUARE_ALLOWED_SCOPES` is too narrow.
4. **Merchant guard.** A token request naming another merchant or organization, or a scope the grant lacks, answers 403. Medusa refuses that Square call and sends nothing.
5. **Sync.**
   - Run the catalog, customer and order imports.
   - Change a count in the Square Dashboard. One inbox row appears, and Medusa's stock equals Square's count.
   - Place an online order at a synced location. One `ADJUSTMENT` reaches Square, and the outbox row is `sent` once.
   - Replaying a delivery only raises `duplicate_count`.
6. **Sandbox suite through the token route.** Run `pnpm --filter medusa test:square-sandbox` with `SQUARE_ACCESS_TOKEN_URL`, `SQUARE_SANDBOX_ORGANIZATION_ID` and `SQUARE_SANDBOX_MERCHANT_ID` set (`apps/medusa/scripts/square-sandbox.mjs`), so it uses the merchant grant instead of the seller's personal token.
7. **Devices.** `GET /admin/square-pos/devices` answers without `INSUFFICIENT_SCOPES`. This checks the `DEVICE_CREDENTIAL_MANAGEMENT` fix.
8. **Revoke.**
   - Disconnect on `/account/square`, or revoke in the Square Dashboard.
   - The host marks the grant revoked, and the token route answers 403.
   - Subscription B's `oauth.authorization.revoked` disconnects Medusa's binding.
   - Queued outbox rows are cancelled.
9. **Record results.** Add them to `EVIDENCE.md`, labelled **Square Sandbox**. Never record a token, secret or signature key.

### Publish a Square catalog to a storefront

Connect the merchant, select Square as the catalog source, and map its Square location to the Medusa stock location and storefront sales channel. The scheduled sync imports new items and variations into Medusa and publishes them to the mapped channel. A catalog change in Square schedules another import. In Medusa Admin, change the product to Draft to hide it or edit its sales channels to choose its audience. Later imports preserve those changes. Existing products that match by SKU keep their Medusa identity.

Test with an item that has two variations. Open the storefront with that channel's publishable key. Hide the product in Medusa, change its price in Square, and confirm that the price changes in Admin while the product stays hidden in Shop.
