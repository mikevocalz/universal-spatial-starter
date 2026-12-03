# W4 patches: what each NYC-MON patch became

[ADR 0010](../../../../docs/adr/0010-payload-and-auth-versions.md) decision 3: test each NYC-MON patch's bug against the new pins, re-create the ones still needed with a regression test that fails without them, and drop the rest with a written reason. NYC-MON's patches were read from `~/nyc-mon/patches` at `718994d8`. The pins they were tested against: `payload` 4.0.0-beta.12, `@delmaredigital/payload-better-auth` 0.40.0-next.2, `better-auth` / `@better-auth/core` / `@better-auth/passkey` 1.7.29, `better-call` 1.4.6.

The bug's case, used for every row below: a Payload `APIError` (name `"APIError"`, numeric `status`, no `statusCode`) thrown while Better Auth writes through `payloadAdapter`. `packages/payload/src/__tests__/integration.test.ts` produces it with a test-only `users` `beforeChange` hook and drives two paths: sign-up (`POST /payload-api/auth/sign-up/email`) and profile update (`POST /payload-api/auth/update-user`).

## Results of the red-green runs

Run against the local Postgres 18 on `/Volumes/QNX`, with the installed patched files edited back to upstream one at a time and restored after. The patches were written while pnpm's release-age gate still held better-auth 1.7.29, so the first run was on 1.7.28 (its `is-api-error.mjs` is byte-identical); the second ran on the final pins after the gate cleared.

| Patches applied | better-auth 1.7.28: sign-up / update-user | better-auth 1.7.29: sign-up / update-user |
| --- | --- | --- |
| none (upstream) | `200` empty / `200` empty | `200` empty / `200` empty |
| `better-call` only | `200` / `200` | `200` / `200` |
| `@better-auth/core` only | `422` / `200` | `422` / `200` |
| both | `422` (Better Auth's "Failed to create user") / `500` | `422` / `500` |

Each patch fixes a path the other does not, so both stay. `patches.test.ts` adds unit cases that fail without each patch.

The lockfile holds two copies of `better-call` 1.4.6 (peer variants for zod 4.6.5 and 4.6.7); better-auth resolves the zod 4.6.7 one. pnpm patches both, because the patch key is the version. A first 1.7.29 run edited only the other copy and wrongly showed the better-call patch as unneeded; the gate run's integration failure caught it, and the table above is the corrected run.

## Fate of each patch

| NYC-MON patch | Fate | Why |
| --- | --- | --- |
| `@better-auth__core@1.7.28.patch` (`isAPIError` name match needs a numeric `statusCode`) | **Re-created** as `patches/@better-auth__core@1.7.29.patch`. Same one-line change. | Still needed: without it sign-up answers `200` with no account. Tests: `patches.test.ts` "does not take a Payload APIError for its own"; `integration.test.ts` "answers sign-up with an error". |
| `better-call@1.4.6.patch`, `isAPIError` hunks (`dist/utils.cjs`, `dist/utils.mjs`) | **Re-created** as `patches/better-call@1.4.6.patch`, with a catalog pin. | Still needed: without it update-user answers `200` and saves nothing. Tests: `patches.test.ts` "renders a Payload APIError thrown by an endpoint as a real 500"; `integration.test.ts` "answers update-user with 500". |
| `better-call@1.4.6.patch`, `toResponse` envelope hunks (`dist/to-response.*`) | **Dropped.** | The envelope (`{ headers, response }`) only reaches `toResponse` when a before-hook returns an inner API call's `returnHeaders` result. In NYC-MON that was `@better-auth/oauth-provider`'s authorize hook, which ATELIER leaves behind (law 11). ATELIER's options define no `hooks.before`; of its plugins only `bearer` has a before-hook, and it returns `{ context: { headers } }` (`better-auth/dist/plugins/bearer/index.mjs:23-48`), which `runBeforeHooks` handles. The bug is still upstream (1.4.6 `dist/to-response.mjs:127-132`). |
| `better-auth@1.7.10.patch` (NYC-MON `main`; `runBeforeHooks` envelope in `dist/api/dispatch.mjs`) | **Dropped.** | Same reason as the row above: no before-hook in ATELIER returns the envelope. Still upstream in 1.7.29 (`dist/api/dispatch.mjs:110-125`). Whoever adds a plugin with a before-hook that calls another endpoint with `returnHeaders: true` re-creates both envelope patches. |
| `@delmaredigital__payload-better-auth@0.40.0-next.0.patch`, error-translation hunks (`withPayloadErrorTranslation` in `dist/adapter/index.js`) | **Dropped.** | With the two `isAPIError` patches both test paths answer an error status, which is what the translation was for; it only added a log prefix. next.2 still rethrows Payload errors raw (`dist/adapter/index.js`, every method's `catch`), so this row is revisited if either `isAPIError` patch is ever dropped. |
| `@delmaredigital__payload-better-auth` patch, JWKS double-s slug hunk | **Dropped.** | Fixed upstream in next.2 (`dist/adapter/index.js:306-316`, delmaredigital/payload-better-auth#52, closed 2026-11-01). `integration.test.ts` "publishes a JWKS whose key verifies the session JWT" checks the key row sits in `jwks`. |

## New in W4: Payload's `me` decodes a Better Auth bearer token

Not a NYC-MON patch. Found by `integration.test.ts` "gives a native client a bearer token": on beta.12, `GET /payload-api/users/me` with `Authorization: Bearer <better-auth token>` answered `500 Something went wrong`, logged `JWTInvalid: Invalid JWT` at `payload/dist/auth/operations/me.js:49`. Payload v4 extracts `Bearer` tokens (`dist/auth/extractJWT.js`, `extractBearerToken`) and `me` decodes whatever it extracted as a Payload JWT. Better Auth's session token is not one. NYC-MON never hit it: its native client sends the session as a cookie.

**Fix, no patch:** `auth.jwtOrder: ['cookie']` in `packages/payload/src/payload.config.ts`. ATELIER never issues Payload's own token (`disableLocalStrategy`), so Payload has nothing to read from that header; `betterAuthStrategy` still reads it and authenticates the request. With the setting removed the test fails with `500`.

## Upstream reports (text for the owner to file; not filed by W4a)

No open issue or PR covers the name collision in better-auth, better-call or payload-better-auth (searched 2026-11-29: `gh search issues --repo better-auth/better-auth isAPIError`, the same for better-call and delmaredigital/payload-better-auth).

### better-auth/better-auth (covers `@better-auth/core` and better-call)

> **`isAPIError` treats any error named "APIError" as Better Auth's, so a Payload `APIError` from the adapter answers `200` with an empty body**
>
> `@better-auth/core` 1.7.29 `dist/utils/is-api-error.mjs:5` and `better-call` 1.4.6 `dist/utils.mjs:59-61` both return true for `error?.name === "APIError"`. Payload CMS's `APIError` has the same name but a numeric `status` and no `statusCode`. When it escapes a database adapter call (for example a Payload collection hook refusing a write through `@delmaredigital/payload-better-auth`), better-call renders it as its own: `status` from `statusCode` (undefined, so the Response defaults to 200), body from `body` (undefined, so empty). Sign-up answers `200` with no body and no user is created; `/update-user` answers `200` and nothing is saved.
>
> Repro: any adapter whose `create` throws `Object.assign(new Error('x'), { name: 'APIError', status: 400 })`, then `POST /sign-up/email`.
>
> Suggested fix: require `typeof error.statusCode === "number"` alongside the name match in both functions. That keeps the cross-realm case the name check exists for, since a real better-call `APIError` always has a numeric `statusCode`.

### delmaredigital/payload-better-auth

> **Adapter rethrows Payload `APIError`s raw, which better-call renders as `200`**
>
> In 0.40.0-next.2 every adapter method in `dist/adapter/index.js` catches, logs and rethrows the Payload error (404s excepted). Because better-call matches errors on `name === "APIError"` (report above), the caller gets `200` with an empty body. Wrapping non-better-call `APIError`s in a plain `Error` with `cause` makes better-call take its unknown-error path and answer 500. NYC-MON carried this as a patch on 0.40.0-next.0.

### payloadcms/payload

> **`me` throws `JWTInvalid` when an external auth strategy uses `Authorization: Bearer`**
>
> 4.0.0-beta.12 `dist/auth/endpoints/me.js:13` takes `currentToken` from `extractJWT`, which now reads `Bearer` tokens, and `dist/auth/operations/me.js:49` passes it to `decodeJwt`. A collection that authenticates with a custom strategy and an opaque bearer token (Better Auth's bearer plugin) gets `500` on `/users/me`, although the strategy authenticated the request. Suggest decoding only when the user was authenticated by Payload's own JWT strategy (`req.user._strategy`), or catching the decode error. Workaround: `auth.jwtOrder: ['cookie']`.
