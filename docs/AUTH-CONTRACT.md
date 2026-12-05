# Auth contract

Accounts live in Better Auth, mounted inside Payload. Medusa never creates an account. It verifies a short-lived Better Auth JWT and maps it to a Medusa customer. This page lists the paths, shapes and rules both sides rely on. Change the code and this page in the same commit.

## Host and mount

| What | Path | Defined in |
| --- | --- | --- |
| Payload REST | `/payload-api/*` | `packages/payload/src/auth/options.ts`, `PAYLOAD_API_ROUTE` (Payload's `routes.api`) |
| Better Auth | `/payload-api/auth/*` | `PAYLOAD_API_ROUTE` + `AUTH_BASE_PATH` (`/auth`), set as Better Auth's `basePath` |
| JWKS | `GET /payload-api/auth/jwks` | Better Auth `jwt` plugin. Public keys only (`{ keys: [...] }`), EdDSA over Ed25519 |
| Session JWT | `GET /payload-api/auth/token` | Signed-in only. Answers `{ token }`, an EdDSA JWT that verifies against the JWKS |
| Health check | `GET /payload-api/auth/ok` | Answers `200 {"ok":true}` |

Two hosts serve the same handler (`packages/payload/src/handler.ts`, `handlePayloadRequest`):

- `apps/web` at `app/payload-api/[...slug]/route.ts`. This is the Better Auth `baseURL` (`BETTER_AUTH_URL`, `http://localhost:3000` in development). Cookies, social callbacks, email links and the JWT `iss` and `aud` all use this origin.
- `apps/admin-vite` at `src/routes/_payload/payload-api.$.ts`, because Payload's admin calls `routes.api` on its own origin. Its origin is `ADMIN_URL` (`http://localhost:5174` in development).

Read the origin from configuration in clients. Never hard-code a host.

- **Web**: the storefront calls `/payload-api` on the `BETTER_AUTH_URL` origin.
- **Native**: send `Origin: spatialstarter://` on every auth call. React Native sets no `Origin`, and Better Auth refuses a credentialed request without one. The server trusts `AUTH_NATIVE_APP_ORIGIN` (default `spatialstarter://`, the scheme in `apps/mobile/app.config.ts`). `packages/auth` sends it through `createAuth`'s `appOrigin` option.

### Trusted origins

`PAYLOAD_ORIGINS` (`packages/payload/src/auth/options.ts`) is the `BETTER_AUTH_URL` origin, `NEXT_PUBLIC_SITE_URL`, `ADMIN_URL` and each entry in `BETTER_AUTH_TRUSTED_ORIGINS`. Payload uses it for CORS and CSRF, and the passkey plugin accepts each one as a WebAuthn origin. Better Auth's `trustedOrigins` adds the native origin, plus `https://appleid.apple.com` when Apple sign-in is on (Apple posts its web callback from there).

Callback URLs must be absolute and on a trusted origin. Better Auth answers `403` to any other.

Payload's own REST writes get a second check. `crossSiteWrite` in `packages/payload/src/handler.ts` refuses with `403` a non-GET request outside `/payload-api/auth` whose `Origin` is not in `PAYLOAD_ORIGINS` or the native origin. A request with no `Origin` passes only with a bearer token, or when the browser does not mark it `Sec-Fetch-Site: cross-site`.

## Sessions

- **Web** uses Better Auth's cookies: `HttpOnly`, `SameSite=Lax`, `Secure` on https.
- **Native** uses the `bearer` plugin. A successful sign-in answers with a `set-auth-token` response header. Store the token in secure storage and send `Authorization: Bearer <token>` afterwards. `packages/auth` does this through `createAuth`'s `tokenStore` option; the app backs it with SecureStore.

Payload's `betterAuthStrategy` accepts either session on `/payload-api/*`, so `GET /payload-api/users/me` returns the signed-in user both ways. Payload never issues its own token (`disableLocalStrategy`), and `auth.jwtOrder: ['cookie']` in `packages/payload/src/payload.config.ts` stops Payload's `me` operation from decoding the Better Auth bearer token as a Payload JWT. Without that setting, every native `users/me` call answers `500`.

## Sign-in methods

Every endpoint is Better Auth 1.7.29's own, under `/payload-api/auth`, with Better Auth's request and response bodies. Nothing wraps them.

| Method | Endpoints | Server configuration |
| --- | --- | --- |
| Email and password | `POST /sign-up/email` `{ email, password, name }`, `POST /sign-in/email` `{ email, password }`, `POST /request-password-reset` `{ email, redirectTo }`, `POST /reset-password`, `GET /verify-email` | Passwords are 10 to 128 characters (`MIN_PASSWORD_LENGTH`, `MAX_PASSWORD_LENGTH`). A reset revokes every other session. See [Email](#email) for when reset and verification mail is sent |
| Passkey | `/passkey/generate-register-options`, `/passkey/verify-registration`, `/passkey/generate-authenticate-options`, `/passkey/verify-authentication` | `@better-auth/passkey` 1.7.29. The RP id is the hostname of `BETTER_AUTH_URL`; a storefront on another site needs `BETTER_AUTH_URL` on a shared parent domain |
| Apple | `POST /sign-in/social` with `{ provider: 'apple', callbackURL }` (web redirect) or `{ provider: 'apple', idToken: { token, nonce } }` (native sheet) | On only when `APPLE_CLIENT_ID` and `APPLE_CLIENT_SECRET` are set. The ID token's audience may be the Services ID or `APPLE_APP_BUNDLE_IDENTIFIER` |
| Google | `POST /sign-in/social` with `{ provider: 'google', callbackURL }` or `{ provider: 'google', idToken: { token } }` | On only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. `GOOGLE_IOS_CLIENT_ID` and `GOOGLE_ANDROID_CLIENT_ID` are extra accepted audiences |
| Two-factor | `/two-factor/*` (Better Auth `twoFactor` plugin) | TOTP with backup codes, issuer `ATELIER`. Any account may enrol; staff do it from `/admin/account`. Once enrolled, a password sign-in answers `twoFactorRedirect` and opens nothing until the code is verified. Not mandatory for any role |
| Session | `GET /get-session`, `POST /sign-out` | |

Rate limits are stored in the database (`rateLimit.storage: 'database'`), because per-instance memory does not hold across serverless functions. On top of Better Auth's defaults: 5 sign-ins, 3 sign-ups and 3 reset requests per minute.

Account linking needs a verified local email and never trusts a provider's `email_verified` blindly (`trustedProviders: []`). Linking a different address is allowed only through an explicit `linkSocial`, because Apple's private relay address never matches. When mail is configured, the owner gets a notice when a sign-in method is added to an account older than five minutes, or when one is unlinked.

### Email

Mail goes through Resend when both `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are set (`createAuthMailer` in `packages/payload/src/auth/email.ts`). With a sender, Better Auth sends reset links, verification links on sign-up and sign-in, change-email confirmations and security notices. Without one, reset and change-email are off and notices are skipped with a log line.

Payload's server-side `payload.sendEmail` uses the same Resend sender. It
accepts one plain recipient address, a subject, and text and/or HTML. It
does not allow callers to override the sender, add recipients, or attach
files. Without a sender it rejects instead of using Payload's console
transport. Better Auth still owns sign-in, recovery and verification;
Medusa's order and appointment messages still use its existing outbox.
Admin Health shows account/Payload mail separately from Medusa mail. Its
configuration status does not verify provider access or delivery.

Sign-in requires a verified email only when `AUTH_REQUIRE_EMAIL_VERIFICATION=true`. Setting it without a sender fails the boot, because every new account would be locked out.

## User shape

`GET /payload-api/users/me` returns `{ user }` with, among others, `id` (number, Payload's serial id), `email`, `emailVerified`, `name`, `image` and `role`.

`role` is one of `customer`, `sales-rep`, `designer`, `merchandiser`, `ops`, `admin` (`ROLES` in `packages/payload/src/access/roles.ts`). Every sign-up is `customer`. Nobody sets their own role: the Better Auth field has `input: false`, and the Payload field is admin-only. Any role other than `customer` opens the Payload admin. To make the first staff account, run `pnpm --filter @acme/payload seed:admin` ([Backend](BACKEND.md#run-it-locally)).

## Session JWT

`GET /payload-api/auth/token` returns a JWT signed by the `jwt` plugin (`definePayload` in `packages/payload/src/auth/options.ts`):

| Claim | Value |
| --- | --- |
| `sub` | The Better Auth (Payload) user id |
| `email` | The account's email |
| `email_verified` | `true` only when Better Auth has verified the address |
| `name` | The display name, or `''` |
| `role` | One of the six roles |
| `stripe_customer_id` | Present only once the user has a Stripe customer |
| `iss`, `aud` | Both the `BETTER_AUTH_URL` origin |
| `exp` | 15 minutes after issue |

`role` can be up to 15 minutes stale after an admin changes it. Re-read the user for anything sensitive. Ordinary session calls carry no `set-auth-jwt` header (`disableSettingJwtHeader: true`); ask `/token` when you need a JWT.

## Medusa side: the customer session

Medusa trusts Better Auth through one auth provider, `better-auth` (`apps/medusa/src/modules/better-auth`). Sign-in to Medusa works like this (`packages/auth/src/commerce.ts` runs it for web and native):

1. `GET /payload-api/auth/token` gives you a Better Auth JWT.
2. `POST /store/identity/session` `{ token }` on Medusa answers `{ token, customer_id, expires_at }`, a Medusa customer token (`exchangeBetterAuthToken` in `apps/medusa/src/identity/session.ts`).
3. `POST /payload-api/users/medusa-link` records the Medusa customer id on the Payload user. Payload asks Medusa's `GET /store/identity/me` which Better Auth user the token belongs to and writes only when it is the session's own user (`packages/payload/src/commerce/link.ts`).
4. `POST /store/identity/cart` hands over the guest cart, if any ([Guest cart merge](#guest-cart-merge)).

### Verification

`createBetterAuthVerifier` in `apps/medusa/src/modules/better-auth/verify.ts` checks each token:

- algorithm `EdDSA` only, against the keys at `BETTER_AUTH_JWKS_URL`, fetched lazily and cached; an unknown `kid` triggers a refetch, so key rotation is picked up;
- `iss` equals `BETTER_AUTH_ISSUER` and `aud` equals `BETTER_AUTH_AUDIENCE` (default: the issuer);
- `sub`, `exp` and `iat` are present, the token is at most 15 minutes old by `iat`, with 5 seconds of clock tolerance;
- `sub` is 1 to 64 characters, and `email` contains `@` and is at most 320 characters;
- `email_verified` is `true`, unless `BETTER_AUTH_REQUIRE_VERIFIED_EMAIL=false`.

`BETTER_AUTH_JWKS_URL` must be https, except on localhost. Production, and any process pointed at a remote database, refuses to boot without `BETTER_AUTH_JWKS_URL` and `BETTER_AUTH_ISSUER` (`readMedusaEnv` in `apps/medusa/src/env.ts`). In development they default to `http://localhost:3000/payload-api/auth/jwks` and `http://localhost:3000`, and the verified-email rule is off unless you turn it on. A rejected token always answers the same `401`; the reason goes only to the log.

### What the exchange does

- The Medusa auth identity's `entity_id` is the Better Auth `sub`. Its user metadata keeps the email and name from the newest token.
- The customer is created on first sign-in (`createCustomerAccountWorkflow`) and updated from the token on every later one: email, first and last name (split at the first space), and the `better_auth_user_id` and `stripe_customer_id` metadata keys. Better Auth owns all of them.
- Resolution runs under a lock on the auth identity, so two devices signing in at once still get one customer.
- The Medusa token expires when the Better Auth token does, never more than 15 minutes out. A signed-out Better Auth session leaves the client no way to renew.

### Routes Medusa closes

`apps/medusa/src/api/middlewares.ts`, `apps/medusa/src/api/identity-guards.ts` and `apps/medusa/src/api/session-guard.ts`. Customers may use only the `better-auth` provider and staff only `emailpass` (`authMethodsPerActor` in `apps/medusa/medusa-config.ts`), so `POST /auth/customer/emailpass/register` is refused too.

| Route | Rule |
| --- | --- |
| `/auth/:actor_type/better-auth*` | Refused, because it would mint a token that outlives the Better Auth session. The provider also rejects any call that sets `actor_type`, however the path is spelled |
| `POST /auth/token/refresh`, `POST /auth/session` | Refused for customer tokens. Customers renew by exchanging a fresh Better Auth token. Staff keep token refresh for Medusa Admin |
| `POST /auth/session` | Refused for everyone outside local development: Medusa would keep that cookie session in one process's memory |
| `POST /store/customers` | Refused. Customers come only from the exchange |
| `POST /store/customers/me` | Cannot write `better_auth_user_id` or `stripe_customer_id` in metadata |

## Guest cart merge

A guest's bag is a Medusa cart, and its id is the guest's only credential. After sign-in the client calls, with the Medusa customer token:

```
POST /store/identity/cart
Authorization: Bearer <Medusa customer token>
Content-Type: application/json

{ "cart_id": "cart_..." }
```

`cart_id` is optional and must match `cart_[0-9A-Za-z]{10,40}`, otherwise `400`. `GET /store/identity/cart` returns the customer's bag without merging. Both answer `{ "cart": ... }`, or `{ "cart": null }` when the customer has none. `mergeGuestCart` in `apps/medusa/src/identity/cart.ts` applies these rules:

- The customer's bag is their newest cart that has not completed.
- With no customer cart, the guest cart becomes theirs (`transferCartCustomerWorkflow`, the workflow behind Medusa's own `POST /store/carts/:id/customer`).
- With a customer cart, the guest lines are added to it (`addToCartWorkflow`, so the same variant adds up its quantities) and then deleted from the guest cart. A retry of the same merge adds nothing twice.
- A completed cart, an unknown id, or a cart that belongs to another account answers `404`. A cart whose customer is a guest record (no account) may move.
- Merges for one customer run under a lock, so two devices signing in together cannot add the same lines twice.
- Only variant ids and quantities move. Medusa prices every line.

[Back to the docs index](README.md)
