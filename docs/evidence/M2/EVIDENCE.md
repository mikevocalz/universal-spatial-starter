# M2 evidence: one identity

Status words: PASS (a command on this branch showed it), NOT VERIFIED (not run here, with the reason).

Local runs used Postgres 18 on port 54329 with no Redis running. Logs are under `/Volumes/QNX/work/atelier-m2-logs/` and `/Volumes/QNX/tmp/`. The gates script is `/Volumes/QNX/work/atelier-m2-gates.sh nomobile`: typecheck, lint, tests, `verify:routes`, the Medusa integration suite and build, the Payload integration suite, the admin and web builds with the secret scan, and Storybook. The Expo exports and budgets are left to CI.

| Done-when (prompt 3 M2) | Status | Shown by |
| --- | --- | --- |
| A Medusa auth provider accepts the Better Auth token, verifies it against the JWKS (issuer, audience, expiry) and resolves or creates the customer for that user id | PASS | `apps/medusa/integration-tests/http/identity.spec.ts`, "turns a Better Auth token into a Medusa customer session, creating the customer once" and "creates one customer when web and native sign in for the first time at once" |
| Better Auth user id on the Medusa customer; Medusa customer id on the Payload user | PASS | Medusa: the same test reads `metadata.better_auth_user_id` and `/store/identity/me`. Payload: `packages/payload/src/__tests__/integration.test.ts`, "Medusa customer link (prompt 3 M2)", five tests, including no REST write, not even an admin's |
| Email and name changes flow from Better Auth to Medusa | PASS | "carries email and name changes from Better Auth to Medusa"; Payload: "puts the name and whether the email is verified in the session JWT" |
| A guest holds a cart; on sign-in it transfers to the customer; reconciled with W4b's bag merge | PASS | "moves the guest bag to the customer on sign-in, and both clients see one bag and one order history"; "never hands one customer another customer's cart". Decision: [DECISIONS.md](DECISIONS.md) 3 |
| Sign-out and token expiry end the Medusa session; no second password or sign-up | PASS | "issues a Medusa token that ends when the Better Auth token does" (the token works, refresh and cookie session are refused, then it fails after expiry); `packages/auth/src/commerce.test.ts`, "ends the Medusa session once Better Auth says the person is signed out"; "has no second sign-up or password anywhere" |
| Forged, expired or wrong-audience token rejected, with tests | PASS | `refused tokens`: another key, expired, wrong audience, wrong issuer, `alg: none`, HS256 keyed with the public key, longer-lived than 15 minutes, no subject, unverified email, tampered payload, missing, not a string; and no customer is created for any of them |
| Access matrix: customer, staff and anonymous on both systems | PASS | Medusa: "access matrix › answers each caller as the table says" (8 routes × 3 callers) and "never makes a Better Auth admin a Medusa admin". Payload: the existing `access-matrix.test.ts` (every collection × every role) and the new field rule test |
| Web-style and native-style clients sign in once and see the same cart and orders | PASS, at the HTTP level | The bag-and-orders test signs in twice (two exchanges, two tokens), merges two guest carts, checks out on one and reads the same cart and order list on both. Both clients present a Better Auth JWT; how each gets it (cookie or bearer) is W4's tested path (`integration.test.ts`, "gives a native client a bearer token"). NOT VERIFIED: a live run with Payload, Medusa and a browser or device together; no simulator runs in this lane |
| Gates pass, CI green on the PR | See the PR | Gates log `/Volumes/QNX/work/atelier-m2-logs/gates-run3.out`; CI on the final head is in the PR checks |

## Also verified

- The percent-encoded provider bypass from the security review: with both guards removed, `POST /auth/customer/%62etter-auth` answered 200 (`/Volumes/QNX/tmp/m2-red.log`); with them, 401.
- Medusa integration suite: 59 of 59, no Redis (`gates/medusa-test.log`).
- Payload integration suite: 37 of 37 (`/Volumes/QNX/tmp/m2-pint.log`).

## Not verified

- Payload and Medusa running together against one real Better Auth key. The Medusa suite uses its own Ed25519 key and a local JWKS shaped like Better Auth's; the Payload suite checks that the real plugin publishes that shape (EdDSA, `kid`, `iss` = `aud` = the origin).
- The `packages/app` screens: no screen calls `createCommerceSession` yet. M5 wires it in with the Medusa bag screens.
