# W4 endpoint contract (W4a server, W4b client)

Written by W4a on 2026-11-29 so W4b (`packages/auth` and the sign-in screens) can build against it before the server PR merges. Paths and shapes here are binding on W4a; if the server changes one, this file changes in the same commit.

## Host and mount

| What | Path | Notes |
| --- | --- | --- |
| Payload REST | `/payload-api/*` | `routes.api` in `packages/payload/src/auth/options.ts` (`PAYLOAD_API_ROUTE`) |
| Better Auth | `/payload-api/auth/*` | `PAYLOAD_API_ROUTE` + `AUTH_BASE_PATH` (`/auth`), Better Auth `basePath` `/payload-api/auth` |
| JWKS | `GET /payload-api/auth/jwks` | Better Auth `jwt` plugin. Public keys only (`{ keys: [...] }`, EdDSA / Ed25519) |
| Session JWT | `GET /payload-api/auth/token` | Signed-in only. `{ token }`, an EdDSA JWT verifiable against the JWKS above. Claims `sub` (user id), `email`, `name` (added in M2, so Medusa can copy it), `role`, `iss` and `aud` (the API origin), `exp` 15 minutes. `role` can be up to 15 minutes stale after an admin changes it; re-read the user for anything sensitive |

Until W4c ships `apps/admin-vite`, `apps/web` serves both mounts from one Next route handler (`apps/web/app/payload-api/[...slug]/route.ts`). The paths do not change when the host moves: the client reads the origin from configuration, never from a hard-coded host.

- Web: same origin as the storefront in development (`http://localhost:3000`). Configure the client `baseURL` from one public variable (W4b names it).
- Native: send `Origin: spatialstarter://` on every auth call (the app scheme in `apps/mobile/app.config.ts`). React Native sets no Origin, and Better Auth refuses cookie-bearing requests without one. The server trusts the value of `AUTH_NATIVE_APP_ORIGIN`, default `spatialstarter://`.

## Sessions

- Web uses Better Auth's cookies (`HttpOnly`, `SameSite=Lax`, `Secure` on https).
- Native uses the `bearer` plugin: a successful sign-in answers with a `set-auth-token` response header; store it in secure storage and send `Authorization: Bearer <token>` afterwards. Payload's `betterAuthStrategy` accepts the same session on `/payload-api/*`, so `GET /payload-api/users/me` returns the signed-in user either way.

## Sign-in methods

All Better Auth 1.7.29 endpoints under `/payload-api/auth`. Bodies are Better Auth's own; W4a adds no wrapper.

| Method | Endpoints | Server configuration |
| --- | --- | --- |
| Email and password | `POST /sign-up/email` `{ email, password, name }`, `POST /sign-in/email` `{ email, password }`, `POST /request-password-reset` `{ email, redirectTo }`, `POST /reset-password`, `GET /verify-email` | Password 10 to 128 characters. Reset and verification mail through Resend when `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are set; with neither, those flows are off and sign-in does not require verification |
| Passkey | `/passkey/generate-register-options`, `/passkey/verify-registration`, `/passkey/generate-authenticate-options`, `/passkey/verify-authentication` | `@better-auth/passkey` 1.7.29. RP id is the hostname of `BETTER_AUTH_URL` |
| Apple | `POST /sign-in/social` `{ provider: 'apple', callbackURL }` (web redirect) or `{ provider: 'apple', idToken: { token, nonce } }` (native sheet) | On only when `APPLE_CLIENT_ID` and `APPLE_CLIENT_SECRET` are set. The ID token audience may be the Services ID or `APPLE_APP_BUNDLE_IDENTIFIER` |
| Google | `POST /sign-in/social` `{ provider: 'google', callbackURL }` or `{ provider: 'google', idToken: { token } }` | On only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. `GOOGLE_IOS_CLIENT_ID` and `GOOGLE_ANDROID_CLIENT_ID` are extra accepted audiences |
| Session | `GET /get-session`, `POST /sign-out` | |

`GET /payload-api/auth/ok` answers `200 {"ok":true}` and is the health check.

Callback URLs must be absolute and on a trusted origin (`BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, the native origin). Others get `403`.

## User shape

`GET /payload-api/users/me` returns `{ user }` with `id` (number), `email`, `emailVerified`, `name`, `image` and `role`. `role` is one of `customer`, `sales-rep`, `designer`, `merchandiser`, `ops`, `admin`. Every sign-up is `customer`; nobody can set their own role (Better Auth `input: false`, and the Payload field is admin-only).

## Guest bag merge

Prompt 3 M2 moved bag ownership to Medusa carts (`docs/evidence/M2/DECISIONS.md` 3). This endpoint stays until M5 moves the bag screens, then goes in a migration. The Medusa side is `POST /store/identity/cart` with the same merge rule.


A guest holds their bag on the device (W4b owns that store). After any successful sign-in, the client sends the guest lines once:

```
POST /payload-api/bags/merge
Authorization / cookie: the new session
Content-Type: application/json

{ "items": [ { "productId": "string", "variantId": "string or omitted", "quantity": 1 } ] }
```

- `200 { "bag": { "id", "items": [ { "productId", "variantId", "quantity" } ] }, "merged": <guest lines applied>, "dropped": <guest lines left out because the bag was full> }`. The client then clears its guest bag.
- Lines with the same `productId` and `variantId` add their quantities. Each line is capped at 99; the bag holds at most 100 lines.
- `401` without a session. `400` when the body is not JSON or fails validation (`errors` lists each problem); nothing is merged. `413` over 64 KiB. `403` for a cross-site request (an `Origin` that is not the storefront, the API host or the native origin).
- Customers cannot `PATCH /payload-api/bags/:id` (`403`): the merge endpoint is the only writer, so it can serialize concurrent merges.
- The merge runs in one database transaction. Sending the same guest lines twice adds them twice, so the client clears its guest bag on the first `200`.
- `GET /payload-api/bags/mine` returns the signed-in customer's bag, same shape as above. A customer with no bag yet gets `{ "bag": { "id": null, "items": [] } }`; the first merge creates the row.

`productId` and `variantId` are opaque strings so the bag survives W5's product schema and the Medusa move (ATELIER Prompt 3). Guest checkout is not part of W4; it lands with the commerce engine (W6 or Medusa M5).
