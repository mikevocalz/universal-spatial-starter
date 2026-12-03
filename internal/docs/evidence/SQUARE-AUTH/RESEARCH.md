# Square merchant authorization research — 2026-11-30

Verified repository pins: Better Auth 1.7.29; Zod 4.6.7; Node 24.22.3.
Better Auth documentation index maps 1.7 to stable docs; checked the exact
v1.7.29 upstream type and session middleware source. The plugin rate-limit
property is max (not the docs example's limit); sensitiveSessionMiddleware
uses authoritative session lookup. Client inference is through
$InferServerPlugin and endpoint paths.

## Research and decisions

| Source | Finding / implemented response |
| --- | --- |
| https://better-auth.com/llms.txt | Match 1.7 docs, no unverified version bump. |
| https://better-auth.com/docs/concepts/plugins | Endpoint and typed client plugin pattern, rate limits, explicit storage adapter. |
| https://github.com/better-auth/better-auth/blob/v1.7.29/packages/core/src/types/plugin.ts | Exact rate-limit contract uses max. |
| https://github.com/better-auth/better-auth/blob/v1.7.29/packages/better-auth/src/api/routes/session.ts | Authoritative sensitive-session middleware. |
| https://better-auth.com/docs/plugins/organization | Merchant permissions require a current membership; owner/admin defaults and multi-role support. |
| https://developer.squareup.com/docs/oauth-api/overview | Confidential code flow, no SSO, 5-minute codes, 30-day access tokens, environment separation. |
| https://developer.squareup.com/docs/oauth-api/walkthrough | Sandbox seller dashboard and session=true; production forces sign-in. |
| https://developer.squareup.com/reference/square/oauth-api | Pinned Square-Version 2026-11-18. |
| https://developer.squareup.com/docs/oauth-api/best-practices | Least privilege, encrypted tokens, seven-day proactive renewal, stale-token alerts, revocation, user-facing status. |
| https://developer.squareup.com/docs/oauth-api/refresh-revoke-limit-scope | Refresh and revoke grant, distinguish code flow versus rotating PKCE refresh tokens. |
| https://developer.squareup.com/reference/square/o-auth-api/RetrieveTokenStatus | Inspect merchant ID, app ID, expiry and actual scopes. |
| https://developer.squareup.com/docs/build-basics/general-considerations/handling-errors | Sandbox and production token introspection; different expired/revoked/unauthorized/insufficient-scope cases. |
| https://developer.squareup.com/reference/square/o-auth/revoke-token | Authorization: Client secret, revoke merchant-wide grant. |
| https://developer.squareup.com/docs/oauth-api/square-permissions | Host allowlist + explicit seller consent; no default payment/bank access. |
| https://developer.squareup.com/reference/square/merchants | Merchant identity and profile. |
| https://developer.squareup.com/reference/square/locations/list-locations | Locations require MERCHANT_PROFILE_READ. |
| https://developer.squareup.com/docs/webhooks/step3validate | HMAC-SHA256 over exact URL + raw request, timing-safe comparison. |
| https://developer.squareup.com/reference/square/o-auth-api/webhooks/oauth.authorization.revoked | Revocation event dedupe and token erasure. |
| https://developer.squareup.com/docs/oauth-api/movetoprod | Separate sandbox/production credentials and HTTPS, seller-facing status and disconnect. |

## Domain glossary

**Merchant**: A Square seller business that can operate multiple locations.

**Organization**: The application's business tenant to which an authorized
merchant connection belongs.

**Merchant connection**: The organization's delegation from Square, distinct
from the Better Auth login session and from a POS payment.

**Pending grant**: A seller consent attempt tied to the initiating authenticated
session and requested scopes.

## Limitations

Not an official Square or Better Auth package. No payment execution or direct
mobile SDK. Private Postgres storage uses explicit SQL migration, not generated
Payload public auth collections. Host organization/membership integration,
webhook mounting, scheduled worker, actual schema migration, real provider
sandbox and release packaging are deliberately not claimed as complete.
The execution environment could not resolve npm to install dependencies; CI
must verify the committed typecheck and test suite.
