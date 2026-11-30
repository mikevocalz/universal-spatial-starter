# Runbook: identity failure

Customers have one account. Better Auth, served by the storefront at `/payload-api/auth`, signs them in and issues a 15-minute session JWT (EdDSA). Medusa trusts that JWT: it fetches the public keys from `BETTER_AUTH_JWKS_URL` and checks the issuer and audience (`apps/medusa/src/modules/better-auth`). Staff sign in to Medusa Admin with Medusa's own invite-only accounts, and to the Payload admin with Better Auth accounts that have a staff role.

## Signs

- Customers sign in on the storefront, but the bag, orders or checkout answer 401.
- Medusa logs `better-auth: token rejected (...)` with the reason.
- Nobody can sign in at all (storefront sign-in fails).
- A staff member cannot open one of the two admins.

## Check, in order

1. **Does the storefront sign in?** If sign-in itself fails, the problem is on `apps/web`: check its deployment logs, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (must be the https origin customers use) and the Neon branch. `curl "$BETTER_AUTH_URL/payload-api/auth/ok"` should answer 200.
2. **Can Medusa read the keys?** From the Medusa server: `curl -sS "$BETTER_AUTH_JWKS_URL"` must return a JSON key set. It must be https outside localhost.
3. **Read the rejection reason** in Medusa's log line:
   - issuer or audience mismatch: `BETTER_AUTH_ISSUER` and `BETTER_AUTH_AUDIENCE` on Medusa must equal the storefront origin exactly (scheme, host, no trailing slash). They change when the domain changes.
   - signature or unknown key: Better Auth rotated its signing key, or Medusa points at another environment's JWKS. Check the URL names this environment's storefront. Medusa refetches keys it has not seen, so a rotation heals once the URL is right.
   - expired or too old: the client clock is far off, or the app did not refresh the token. Tokens live 15 minutes by design.
   - email not verified: in production Medusa refuses unverified emails (`BETTER_AUTH_REQUIRE_VERIFIED_EMAIL`). The customer has to finish email verification, which needs Resend configured.
4. **CORS.** A browser 401 or CORS error only on the web storefront: `STORE_CORS` and `AUTH_CORS` on Medusa must list the storefront origin.
5. **Staff, Medusa Admin.** Medusa Admin accounts are separate. An admin invites the person (Settings → Users). A forgotten password is reset from the sign-in page. If `JWT_SECRET` or `COOKIE_SECRET` changed, every staff member signs in again; that is expected.
6. **Staff, Payload admin.** The person's Better Auth account needs a staff role: `pnpm --filter @acme/payload seed:admin --email <address>` against that environment promotes it. `ADMIN_URL` must be the admin's origin, or its sign-in requests are refused as cross-origin.

## Fix

Correct the variable, restart both Medusa processes (or redeploy the storefront), then sign in as a test customer and open the bag. Never turn off `requireVerifiedEmail` or widen the issuer check to get customers through; fix the configuration instead.

If a secret leaked, rotate it ([Operations, variables and secrets](../OPERATIONS.md#variables-and-secrets)). Rotating `BETTER_AUTH_SECRET` signs every customer out.

[Operations](../OPERATIONS.md)
