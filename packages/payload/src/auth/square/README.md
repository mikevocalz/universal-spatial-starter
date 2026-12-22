# Better Auth Square merchant plugin (draft)

This is reusable merchant authorization, not Square sign-in or a POS/payment SDK.
Square does not implement OpenID Connect/SSO. A seller grants an existing app
organization access to Square; this never creates a Better Auth user or account
link. Medusa and other commerce integrations remain separate consumers.

## Supported interface

Standalone compatibility contract (pinned by `scripts/verify-square-package.mjs`): `better-auth` 1.7.30, `@better-auth/core` 1.7.30, `better-call` 1.4.9, Node.js `>=24`, direct runtime dependency `zod` 4.6.7, and Square API version 2026-11-18. The isolated package build installs these exact Better Auth peers from the public registry with strict peer-dependency checks; it does not inherit the monorepo workspace catalog or patches. Build-only tooling is TypeScript 7.0.2 and `@types/node` 26.6.12. The host application may use workspace/catalog declarations internally, but a published consumer must satisfy this exact peer contract unless a separately tested release changes it.
The code is inside the starter for now, with separate server and client exports.
It has no dependency on Payload APIs, Medusa or Expo. The standalone package
build stages the same canonical sources into a temporary directory, compiles
ESM and declaration files, runs the provider-fixture tests against unpatched
registry dependencies, packs a local npm tarball, and checks an independent
consumer with exact Better Auth 1.7.30 peers. Run
`node packages/payload/scripts/verify-square-package.mjs` from the repository.
The CI job publishes only a workflow artifact, never to npm. The provisional
package name is `@acme/better-auth-square`; public naming, expanded peer
compatibility, and npm publication require separate decisions. A passing
standalone build does not prove Square Sandbox or host integration.

- POST /square/connect — initiate consent for the current authenticated organization.
- GET /square/callback — Square's fixed callback, same user/session and one-time state.
- GET /square/status — check live token status and granted scopes.
- GET /square/merchant — merchant profile.
- GET /square/locations — list authorized merchant locations.
- GET /square/health — read-only health for one organization: connection status,
  merchant, granted versus allowed scopes, locations, last renewal and next due
  time, last renewal failure, webhook setup and last verified delivery, and one
  `configurationValid` flag. Owner/admin
  of that organization only. Response type `SquareOrganizationHealth`, exported
  from the client entry point.
- POST /square/refresh — renew the merchant token.
- POST /square/disconnect — revoke the full merchant grant and clear credentials.
- Dedicated POST webhook handler (raw bytes); handles oauth.authorization.revoked.
- Server-only getAccessToken(organizationId, requiredScopes) for authorized jobs.
- The starter's host (not the plugin) exposes getAccessToken to one other
  server: POST /payload-api/square/access-token, closed unless
  SQUARE_SERVICE_SECRET is set. Medusa's Square sync and point of sale call it
  with a bearer secret, the organization, the merchant they expect and the
  scopes of the Square call; the host answers 403 for an inactive grant,
  another merchant or a missing scope. No browser or session can reach it,
  and Medusa keeps a token in memory for at most five minutes.
- Scheduled refreshDueConnections() for proactive token renewal and expired grant cleanup.
- Server-only health() for operator monitoring: aggregate counts (active,
  disconnected, revoked, renewal due, renewal overdue, expired, pending
  consents) and the last revocation delivery time, with no tenant identifiers.
  The host's operator route `GET /payload-api/square/health` (scheduler bearer
  secret) adds the per-setting checks: presence and validity, never values.
  Status responses also carry `renewal`: `current`, `due` (six days) or
  `overdue` (eight days, Square's alert threshold).

The server plugin uses Better Auth's authoritative sensitive-session middleware.
The host must provide an organization membership lookup from Better Auth's
organization plugin or equivalent. No client-provided role or global admin
flag is trusted. Only owner/admin are accepted by the helper by default.

## Configuration

1. Create a Square application in the developer console. Use separate Sandbox
   and production credentials and registered callbacks.
2. Apply schema.sql with the host's reviewed PostgreSQL migration process in
   a private schema. Give only the service DB role access; never expose these
   tables via Payload REST/GraphQL or public database APIs. Use a pg-compatible
   pool with transactions (not statement pooling). Set a fixed private-schema
   search_path on every connection of the dedicated Square pool, for example
   pg Pool options '-c search_path=square_private,pg_catalog'. Do not use
   this restricted pool as the Better Auth main database.
3. Load a 32-byte AES key from a server secret manager; configure a versioned
   keyring. Never put the key, Square secret, or merchant tokens into public
   environment variables, logs, telemetry or client bundles.
4. Mount the plugin and the webhook route; wire up the organization permission
   lookup. Enable Better Auth database-backed rate limiting.
5. Register the exact HTTPS webhook URL and subscribe to
   oauth.authorization.revoked in the Square Developer Console. The webhook
   signature key is different from the OAuth client secret.
6. Schedule refreshDueConnections in a durable worker at least daily. Wire
   onRefreshFailure to deduplicated operational alerts. Tokens become due at
   six days (one day of slack before Square's seven-day recommendation);
   stale tokens at eight days trigger an alert when status is checked.
7. In sandbox, open the sandbox seller dashboard before clicking the consent
   link. The plugin uses session=true in sandbox and false in production.

The plugin is a confidential-server authorization-code flow. Web merchant
onboarding requires the same Better Auth browser session to complete the
callback; it must not be used as a direct native/public-client OAuth flow.
Native clients can use the authorized server APIs, but the secure native-to-web
session handoff or a separate PKCE implementation requires its own validation.
Do not expose a mobile app secret or access/refresh token.

### Environment variables

The plugin reads no environment itself. Hosts should source its options from
these server-only names (listed in the root `.env.example`):

| Variable | Option |
| --- | --- |
| `SQUARE_ENVIRONMENT` | `config.environment` (`sandbox` or `production`) |
| `SQUARE_APPLICATION_ID` | `config.clientId` |
| `SQUARE_APPLICATION_SECRET` | `config.clientSecret` |
| `SQUARE_REDIRECT_URI` | `config.redirectUri` (ends in `/square/callback`) |
| `SQUARE_TOKEN_KEYS` | JSON of key id to base64 string; decode each with `Buffer.from(value, 'base64')`, verify exactly 32 bytes, pass the resulting Uint8Array map as `keyring.keys` |
| `SQUARE_TOKEN_ACTIVE_KEY_ID` | `keyring.activeKeyId` |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | webhook `signatureKey` |
| `SQUARE_WEBHOOK_NOTIFICATION_URL` | webhook `notificationURL` (exact registered HTTPS URL) |

### Server composition

```ts
import { betterAuth } from 'better-auth';
import { organization } from 'better-auth/plugins/organization';
import {
  squareMerchant, createSquareMerchantService, createSquarePostgresStore,
  createSquareOrganizationAuthorizer, createSquareTokenCipher,
  squarePostgresDatabase, createSquareWebhookHandler,
} from '@acme/payload/square/server';

// All inputs below must be provided by the host's server configuration:
// squarePool: dedicated private-schema pg pool; pool: primary auth database;
// lookupMembership: authoritative DB lookup;
// config: environment, clientId, clientSecret, redirectUri, allowedScopes;
// keyring: activeKeyId and keys; returnURL: same-origin settings page.
const store = createSquarePostgresStore(squarePostgresDatabase(squarePool), config,
  createSquareTokenCipher(keyring));
const options = {
  config, store, returnURL,
  canManageMerchant: createSquareOrganizationAuthorizer({ lookupMembership }),
  onRefreshFailure: reportMerchantRefreshFailure,
};
export const auth = betterAuth({
  database: pool,
  rateLimit: { enabled: true, storage: 'database' },
  plugins: [organization(), squareMerchant(options)],
});
export const merchantService = createSquareMerchantService(options);
export const squareWebhook = createSquareWebhookHandler({
  store, notificationURL, signatureKey,
});
```

The starter's existing Payload-backed Better Auth configuration now mounts
these plugins only with `SQUARE_ENABLED=true` and complete Sandbox settings.
Because the starter has no Better Auth organization schema, its host-owned
private organization and membership tables are an explicit authority, not
the user's global Payload role. The host is off by default
(`SQUARE_ENABLED=false`) and accepts Sandbox only; its private schema comes
from `pnpm --filter @acme/payload migrate:square-host`, run separately on a
migration-owner connection.
Independent verification, Sandbox credentials and activation remain gated.

### Browser client

```ts
import { createAuthClient } from 'better-auth/client';
import { squareMerchantClient } from '@acme/payload/square/client';

const authClient = createAuthClient({ plugins: [squareMerchantClient()] });
const result = await authClient.square.connect({
  organizationId,
  scopes: ['ITEMS_READ', 'ORDERS_READ'],
});
if (result.data?.authorizationURL) window.location.assign(result.data.authorizationURL);
const status = await authClient.square.status({ query: { organizationId } });
const merchant = await authClient.square.merchant({ query: { organizationId } });
const locations = await authClient.square.locations({ query: { organizationId } });
await authClient.square.disconnect({ organizationId });
```

Never send OAuth tokens to a browser. Show the scopes, merchant name, locations,
connection status and last refresh in a merchant settings page. Use a fixed
return page to display connected/denied/failed. Redact the callback query string
(code/state) from access logs, Sentry and PostHog.

## Scope policy

Default is MERCHANT_PROFILE_READ for merchant and location discovery.
An application may explicitly allow additional scopes in server config;
seller requests must be a subset of that allowlist. Additional permissions
require a new consent flow, and existing active scopes are included in the
upgrade request. Token introspection checks actual scope, merchant and app
identity after exchange/refresh. Never add all scopes by default.

Use the [Square permissions reference](https://developer.squareup.com/docs/oauth-api/square-permissions)
for each operation. Examples: ITEMS_READ/WRITE for catalog; INVENTORY_READ/WRITE
for inventory; ORDERS_READ/WRITE for orders; PAYMENTS_READ/WRITE for payments
and Terminal checkout; CUSTOMERS_READ/WRITE for CRM; APPOINTMENTS_READ plus
APPOINTMENTS_ALL_READ for seller-level booking reads, and APPOINTMENTS_WRITE
plus APPOINTMENTS_ALL_WRITE for seller-level booking writes. Other Square
capabilities may require additional scopes, plan eligibility, or approval.
Payment execution, inventory sync, appointment management, location mapping and
POS devices are not provided by this auth plugin.

## Security and operational decisions

- Separate app/environment namespace and one merchant per organization.
  A unique merchant constraint prevents cross-tenant linkage, including old
  inactive merchant records. Account transfer is an explicit support procedure.
- State is random, hashed in storage, bound to user and session, expires in
  ten minutes, consumed by one atomic DELETE. An atomic UPSERT and unique
  actor/organization index enforce a single pending grant even across
  concurrent workers; an older start cannot overwrite a newer grant.
  Reapplying the schema on a pre-release database with duplicate pending
  grants fails closed; reconcile those grants before retrying the migration. Square's returned authorization
  code itself expires after five minutes. Never retry an exchange blindly.
- AES-256-GCM binds ciphertext to application, tenant and merchant. Retain old
  keys until credentials are re-encrypted or renewed; new writes use active key.
- Postgres advisory and row locks serialize refresh/connect/disconnect.
  Signed revocation events have durable deduplication and timestamp guards;
  older revocations do not clear a newer grant. The authorization timestamp
  is captured when the approved callback begins exchange, before verification;
  the original consent-start timestamp is persisted separately in
  consent_intent_at to order overlapping flows. The idempotent schema upgrade
  backfills legacy rows from authorized_at. A confirmed disconnect advances
  the intent watermark, blocking callbacks that consumed state before it.
  Synchronize host and PostgreSQL clocks; apply the private schema migration
  before enabling the updated plugin.
- The PostgreSQL store can revoke a full grant by locked merchant metadata
  even when an old encryption key is unavailable. Provider errors retain
  ciphertext and the retry path. A confirmed disconnect clears pending grants.
  Status distinguishes the full grant from the access-token status; inactive
  grants return no current scopes, permitting reduced-scope consent.
- If exchange succeeds but storage fails, do not automatically revoke the entire
  merchant grant (it may belong to an existing authorized tenant). Return
  failure, alert securely and require a fresh authorization/reconciliation.
- A failed refresh or revoke does not falsely report success. Preserve records,
  retry through a controlled worker, inspect status and handle revoked/expired
  or insufficient scopes. Do not log provider response bodies.
- Webhook handler validates the exact subscription URL and raw body with
  constant-time HMAC comparison, limits body size and acknowledges only
  persisted revocations. HTTPS and server-level request timeouts are required.

## Sandbox acceptance run

`node packages/payload/scripts/square-sandbox-lifecycle.mjs` drives a running
local Payload (default `http://localhost:3000`) through the real Square Sandbox
and prints one JSON line per step, with no tokens, codes or secrets. It reads
the Sandbox application ID, secret, webhook signature key and location ID from
the macOS Keychain (service `square-sandbox`), and `SQUARE_REFRESH_SECRET`,
`SQUARE_WEBHOOK_NOTIFICATION_URL` and `SQUARE_HOST_MIGRATION_DATABASE_URL`
from the environment. Steps: provision a test organization, cross-organization
denial, consent and callback (one-use state replay), token introspection,
merchant and location discovery, manual refresh, scheduled renewal through
`/payload-api/square/refresh-due`, scope upgrade, disconnect, reduced-scope
reconnection, revocation outside the app confirmed by Square's signed webhook,
signature and replay checks, and organization health. The header comment of
the script describes the consent handoff. `SQUARE_ACCEPTANCE_CONNECT_ONLY=1` stops
after consent and discovery and leaves the Sandbox seller connected, for suites
that call `/payload-api/square/access-token` afterwards.

Square allows an `http://localhost` redirect URL in Sandbox only
([OAuth overview](https://developer.squareup.com/docs/oauth-api/overview),
"For testing purposes using the Square Sandbox, you can use HTTP with localhost";
[OAuth walkthrough](https://developer.squareup.com/docs/oauth-api/walkthrough)).
In the code flow a refresh returns the same refresh token; only PKCE rotates it
([ObtainToken](https://developer.squareup.com/reference/square/oauth-api/obtain-token)).
The store keeps a new refresh token whenever Square returns one.

## Verification before enabling

Run pnpm --filter @acme/payload typecheck, lint and test. Execute real PostgreSQL
migration, concurrent state consumption, cross-tenant unique constraint,
refresh/revoke race, replay and rollback tests in an isolated database.
Complete end-to-end Square sandbox consent/denial, introspection, merchant and
locations, renewal, permission upgrade, disconnect and external revocation.
Confirm browser callback cookie/session behavior, no secrets in client bundle
or logs, test the host organization adapter and scheduler, and perform security
review before enabling production.

The [dedicated CI run](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46589797714)
passed 27 Square tests with no skips, including isolation, concurrency, rollback
and revocation against a disposable PostgreSQL database. The provider fixtures
are mocked. The merged base commit `d4876ef` later passed 32/32 dedicated PostgreSQL and host
checks and 23/23 standalone checks ([CI run](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46691871084)). These are historical results, not evidence for subsequent commits. Real Square Sandbox acceptance was subsequently completed on December 4, 2026: run `20261204021547-0c567f` recorded 15 passed, zero failed and zero skipped, including browser consent/callback, token and merchant discovery, renewal, scope changes, disconnect, external revocation and signed revocation webhook delivery. See [PR #148](https://github.com/mikevocalz/universal-spatial-starter/pull/148) and [closed issue #110](https://github.com/mikevocalz/universal-spatial-starter/issues/110). This is historical Sandbox evidence; it does not establish the state of a current production merchant connection or host deployment.

A failed revoke request (including general 401, 403 or 404) does not confirm grant removal. Retain credentials for a retry; only confirmed successful revocation or a verified full-grant webhook clears them. Webhook revocation ordering uses the provider's `data.object.revocation.revoked_at`, not delivery creation time. See [Square RevokeToken](https://developer.squareup.com/reference/square/o-auth/revoke-token) and [revocation webhook](https://developer.squareup.com/reference/square/o-auth-api/webhooks/oauth.authorization.revoked).
