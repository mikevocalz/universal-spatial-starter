# M2 review

An `ecc:security-reviewer` subagent read the diff (`git diff origin/main...HEAD`) before the PR left draft, and tested the matcher against express 5.3.0. Each finding and what was done:

| # | Finding | Severity | Done |
| --- | --- | --- | --- |
| 1 | `POST /auth/customer/%62etter-auth` slipped past the `/auth/:actor_type/better-auth{*splat}` matcher (Express matches the raw path, then decodes params) and reached Medusa's generic route, which signs a token with the global `jwtExpiresIn` (1 day), outliving Better Auth sign-out. | Medium | Fixed twice over. The provider refuses any call that carries `actor_type`, which only the generic route sets. A second middleware on `/auth/:actor_type/:auth_provider{/*splat}` compares the decoded, lowercased provider name. The integration test sends `%62etter-auth`, `Better-Auth` and a trailing slash for both actors. With both guards removed the test fails with a 200, so it does catch the bypass (`/Volumes/QNX/tmp/m2-red.log`). |
| 2 | Medusa trusted the token's email without knowing whether Better Auth had verified it. | Low to medium | The JWT carries `email_verified`, and production refuses `false` ([DECISIONS.md](DECISIONS.md) 10). Tested with the rule on. |
| 3 | Anyone who knows a guest cart id can claim it, and two concurrent merges could add the same lines twice. | Low | The merge is locked per customer. Claiming by id is Medusa's own guest model and is accepted (DECISIONS 11). |
| 4 | An email change that collides with another customer answered 500 on every later sign-in. | Low | Now 409 with a log line. |
| 5 | Payload sent the Medusa token over plain http in any environment. | Low | `MEDUSA_BACKEND_URL` must be https unless the host is local. |
| Hardening | `jose`'s `maxTokenAge` checks `iat` only, so a long `exp` would carry into the Medusa token. | | The Medusa token is capped at 15 minutes. |

The reviewer also checked and found sound: EdDSA-only verification (no `none`, no HS256 confusion), fixed JWKS URL with no SSRF through `kid`, no path from a Better Auth account to a Medusa admin, `/store/identity/me` answering from the auth identity rather than editable metadata, the Payload link endpoint (server-configured URL, `redirect: "error"`, owner check, unique column), the customer-creation lock, and the strict-mode secret checks.
