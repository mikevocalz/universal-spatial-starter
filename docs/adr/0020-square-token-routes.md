# 20. Payload hands Square tokens to Medusa through two service routes

Date: 2026-12-04

## Status

Accepted. Narrows the earlier rule in `packages/payload/src/auth/square/README.md` that `getAccessToken` is server-only and never exposed over HTTP.

## Context

The Square merchant connection lives in Payload as a Better Auth plugin (`packages/payload/src/auth/square`). It holds each merchant's OAuth access and refresh tokens, encrypted with the keyring in `SQUARE_TOKEN_KEYS`, and renews them. The plugin's rule was that `getAccessToken(organizationId, requiredScopes)` runs only inside the Payload process and is never reachable over HTTP.

Medusa needs those tokens. The Square sync reads and writes catalog, inventory, orders and customers, and the point of sale creates orders, takes payments and refunds, all as the merchant. The point of sale also has to sign staff devices into Square's Mobile Payments SDK, which authorizes with a seller access token and a location id; Square has retired the Reader SDK's mobile authorization code.

Two ways to give Medusa a token were open:

1. Load the plugin inside Medusa and decrypt the tokens there.
2. Keep the tokens in Payload and let Medusa ask Payload for one per call.

## Decision

Payload's Square host (`packages/payload/src/square-host/host.ts`) exposes two server-to-server routes, and Medusa (`apps/medusa/src/square-sync.ts`) is their only caller.

**`POST /payload-api/square/access-token`** returns the merchant's access token for one Square call:

- The route answers 404 unless `SQUARE_SERVICE_SECRET` is set. The secret is at least 32 characters and differs from the OAuth secret, the webhook signature key and the refresh secret. Payload and Medusa each refuse a reused secret at start-up.
- The caller sends `Authorization: Bearer <SQUARE_SERVICE_SECRET>`, compared in constant time. Anything else answers 401, before any database work.
- The body names the organization, the merchant the caller expects and the scopes the call needs. Payload answers 403 when the grant is not active, belongs to another merchant or lacks a scope, and checks the merchant again after reading the token.
- Medusa keeps a token in memory for at most five minutes, and less when the token expires sooner. It never writes it to disk, logs, Sentry or PostHog.
- Responses carry `Cache-Control: private, no-store`.

**`POST /payload-api/square/device-token`** returns a token for one staff device:

- The same secret, bearer check and merchant check as the access-token route.
- Payload refuses unless the stored grant holds `MERCHANT_PROFILE_READ`, `PAYMENTS_WRITE` and `PAYMENTS_WRITE_IN_PERSON`. It then calls Square's ObtainToken with the refresh token, `short_lived: true` and only those three scopes. Square returns a token that expires in 24 hours. Payload checks the token's scopes and expiry with Square before answering.
- Medusa asks for one only for a `cashier` or `manager` at that location with a register session open, and never caches it. The device keeps it in memory and signs the SDK out when the register closes, the staff member signs out or the token expires.
- The refresh token and the full-scope access token never leave Payload.

Neither route is reachable from a browser or an app session; both take only the service bearer.

## Why not load the plugin in Medusa

- Medusa's build is CommonJS and cannot load Payload's ESM sources.
- Loading it would put a second copy of the token keyring in Medusa. With the routes, one process holds the decryption keys, and rotating a key touches one service.

## Consequences

- The "never over HTTP" rule becomes "only to one named service that holds the service secret, with per-call merchant and scope checks".
- Medusa depends on Payload being reachable for every Square call. When the route is closed or down, Medusa reports `unavailable` and makes no Square call. Square sync and POS sales stop; the rest of the store keeps working.
- A leaked `SQUARE_SERVICE_SECRET` lets its holder ask for any connected merchant's token, limited to the scopes each merchant granted. Rotate it on both services together.
- Device tokens are limited to in-person payment scopes and expire within a day, so a lost phone holds a narrow token for at most 24 hours.

## Revisit when

Medusa can load the plugin natively without a second keyring, or Square offers a device credential that does not come from the seller's OAuth grant.

## References

- Square OAuth ObtainToken: https://developer.squareup.com/reference/square/o-auth-api/obtain-token
- Square Mobile Payments SDK: https://developer.squareup.com/docs/mobile-payments-sdk
- [Square integration](../integrations/square.md)
- [Square in-person payments](../SQUARE-IN-PERSON-PAYMENTS.md)
