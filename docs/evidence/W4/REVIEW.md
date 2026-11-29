# W4a review

Three review subagents read the staged diff before the first push: `ecc:security-reviewer`, `ecc:database-reviewer` (with read-only SQL against the local `starter` database) and `ecc:typescript-reviewer` (which also ran `tsc`, `eslint` and the unit tests). Each finding was checked against the code before acting on it.

| # | Finding (reviewer) | Severity | Resolution |
| --- | --- | --- | --- |
| 1 | A customer could `PATCH /payload-api/users/:id` with a new `email`, skipping Better Auth's change-email confirmation (security, TypeScript) | high | `email` field update is admin-only. `integration.test.ts` "keeps email changes out of Payload REST" |
| 2 | Production started with no `BETTER_AUTH_URL` (fell back to localhost) or a plain-http one, which feeds passkey RP id, JWT issuer and origins (TypeScript) | high | `readAuthEnv` refuses production without an https `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET`; a malformed URL throws a named error. `handler.test.ts` |
| 3 | Preview branches defaulted to `main` as parent, copying production sessions and password hashes into a job that runs PR code; the parent-name guard could never fire (database) | high | `NEON_PREVIEW_PARENT` is required and must not be `main` or `production`; Dependabot skipped; job timeouts. ADR 0011 updated |
| 4 | Payload's CSRF list does not cover writes authenticated by the Better Auth cookie (security) | medium | Same-origin check on non-auth writes in `handler.ts` (`DECISIONS.md` A9). `handler.test.ts`, integration "refuses a cross-site write" |
| 5 | A customer's direct `PATCH /bags/:id` bypassed the merge lock and could lose lines (database) | medium | Bag update is admin-only (`DECISIONS.md` A10); integration test expects `403` |
| 6 | `GET /bags/mine` wrote a row and took a lock (security, TypeScript) | medium | Read-only now; `{ id: null, items: [] }` until the first merge. `CONTRACT.md` updated |
| 7 | No body-size limit before parsing the merge body; bad JSON and bad shape gave one message (security, TypeScript) | medium | `413` over 64 KiB, checked on `content-length` and on the text; distinct `400` for non-JSON. Integration test |
| 8 | `rate_limits.last_request` defaulted to a constant: the plugin evaluated `Date.now()` once at config time (database) | medium | `customizeCollection` removes the default; migration regenerated |
| 9 | No indexes on `verifications.identifier`, `accounts (provider_id, account_id)`, `passkeys.credential_i_d`, `sessions.expires_at` (database) | medium | Added through `customizeCollection` (`src/auth/collections.ts`); the accounts pair is unique |
| 10 | `migrate:down` of the initial migration fails: `migrateDown` deletes from `payload_migrations` and `payload_preferences` after `down()` drops them (database) | medium | Confirmed by running it on `starter`. Keeping those tables in `down()` broke the next `up()`, so the generator's `down()` stays, with a comment; a follow-up in `INVENTORY.md` |
| 11 | The fixed development Payload secret applied whenever `NODE_ENV` was not `production` (security, TypeScript) | medium | Fixed value only for `development` and `test`; otherwise a random secret per process |
| 12 | Public-prefix leak check named five variables only (TypeScript) | medium | Any public name containing `SECRET`, `PASSWORD`, `PRIVATE_KEY`, `DATABASE` or `POSTGRES` is refused too. `env.test.ts` |
| 13 | `mergeLines` dropped lines past 100 silently (TypeScript) | medium | Response carries `dropped`. `bags-merge.test.ts` |
| 14 | `killTransaction` ran for a caller-owned transaction, and a rollback error could replace the original (database, TypeScript) | low | Only the owner rolls back; a rollback failure is logged and the original error rethrown |
| 15 | A thrown error in `handlePayloadRequest` answered without the private cache headers (TypeScript) | low | Caught, logged, answered `500` with `Cache-Control: private, no-store` |
| 16 | The integration test drops the `payload` schema of whatever database the variable names (database) | low | Refuses anything but a local database whose name ends in `_test` |
| 17 | The role-escalation test accepted two outcomes (TypeScript) | low | Asserts the real one: `200`, account created as `customer` |
| 18 | The access matrix counted any of five query shapes as "own" for every collection (TypeScript) | low | Each collection's own-query is named exactly; a query on the wrong field fails |
| 19 | The DATABASE_URL boundary test missed `DB_URL`, `POSTGRES`, `NEON` names, destructuring reads and `...process.env` forwarding (TypeScript) | low | Patterns widened |
| 20 | Staged-upload tokens accepted any size at issue, and the HMAC input had no domain tag (TypeScript) | low | Size 1 byte to 25 MB on issue and read; HMAC input prefixed. `handler.test.ts` |
| 21 | JWKS test did not check for a `privateKey` field (security) | low | Added |
| 22 | Users delete would fail while the user owns rows with NOT NULL, SET NULL foreign keys (database) | low | Already handled by the `beforeDelete` hook; integration test "deletes a user who still has a session and a bag" added |

Not changed, with reasons:

- Sales reps read every user row (security #2): intended, `DECISIONS.md` A7.
- The native scheme in `trustedOrigins` (security #4): Better Auth's Expo integration needs it, and NYC-MON runs the same. W4b's native sign-in uses ID tokens or PKCE, not tokens in redirect URLs.
- The `role` claim can be 15 minutes stale after a demotion (security #6): written into `CONTRACT.md` for verifiers.
- Malformed bag rows dropped by `linesFromDoc` (TypeScript #6): rows are written only through validated fields; nothing else writes them.
- `lock.ts` reaches into the adapter's `sessions` map (TypeScript #11): read from `@payloadcms/drizzle` 4.0.0-beta.12 by the database reviewer (keyed by transaction id, pinned client); the integration test exercises it on every merge, so an adapter change fails CI.
- Action SHA pinning, pool timeouts, a separate migrate URL, rate limits on bag routes: follow-ups in `INVENTORY.md`.

CI and PR-bot review threads are answered on the PR.

## Devin Review on #59 (599a33a)

| Thread | Resolution |
| --- | --- |
| `load-config.ts:16`: the integration test kept a `DATABASE_URL` already in the environment, so the schema drop could hit a database the `_test` check never saw | Real. The test now sets `DATABASE_URL` to the checked URL outright. Re-run with `DATABASE_URL` pointing at the `starter` database: the suite passed and `starter`'s schema was untouched |
| `bunnyMedia.ts:193`: a REST `select` narrows `doc`, so the hooks could miss filenames and skip the Bunny upload or delete | Real. `afterChange` reads filenames from the incoming data as well as `doc`; a new `beforeDelete` reads the full document and `afterDelete` deletes from it |
| `options.ts:111`: passkey ceremonies on a storefront origin fail, since the verifier accepted only the API origin | Real when the storefront is its own origin. `origin` is now every Payload origin; the RP id note says a separate site needs a shared parent domain |
| `endpoints.ts:58`: a merge body without `Content-Length` was buffered whole, and counted in characters | Real. The body is read as a stream and cut off at 64 KiB of bytes |

## W4b (auth client, account screens, guest bag merge)

Three review subagents read commit `20f63b4` cold, read-only: `ecc:react-reviewer`, `ecc:security-reviewer` and `ecc:a11y-architect`. Each finding was checked against the code before acting on it. "Fixed" names the change; "Open" names who owns it.

### React (`ecc:react-reviewer`)

| # | Finding | Severity | Outcome |
| --- | --- | --- | --- |
| R1 | The merger kept a settled merge's promise forever, so signing in again with the same guest lines replayed the old reply and dropped the new lines | high | Fixed. `createGuestBagMerger` forgets a key once it settles, and the Idempotency-Key is now minted per guest bag (`pendingMergeFor`) instead of derived from person and lines |
| R2 | A merge reply landing after sign-out installed the account bag on a signed-out device | high | Fixed. The hook drops a reply unless the confirmed session user still matches |
| R3 | A failed session read (offline, 5xx) looked like a sign-out and emptied the bag | medium | Fixed. The hook acts only on a confirmed session: pending or errored reads are skipped |
| R4 | Lines added while signed in stay local and can be lost | medium | Open, tracked as decision 5 in `DECISIONS-W4b.md`: the bag's server read and write paths are W6 |
| R5 | Only a `NETWORK` session error showed the "could not reach your account" banner; other errors fell through to the sign-in chooser | medium | Fixed. Any session error without a user shows the banner |
| R6 | Sign-in redirected twice, and on native `replace` left two Account screens in the stack | medium | Fixed. One effect leaves the screen: `back()` on native, `replace` on web |
| R7 | The bearer token was stored in `onSuccess` while Better Auth's own session refetch could leave first, without the token | medium | Fixed. After the token write, the client signals a session refetch |
| R8 | `useSession` returns a new `user` object each render | low | Accepted. No effect depends on the object; the merge hook keys on the id string |
| R9 | An Android build with only the iOS Google client id hides Google silently | low | Accepted; `.env.example` names both variables |

### Security (`ecc:security-reviewer`)

| # | Finding | Severity | Outcome |
| --- | --- | --- | --- |
| S1 | Retrying on no reply, 502 or 504 could add the guest lines twice: the contract's merge adds quantities and does not dedupe | high | Fixed on the client. In-run retries only for 408, 425, 429 and 503; every request has a 15 s timeout; no reply, 500, 502 and 504 end the run. Open for W4a: honour `Idempotency-Key` on `POST /payload-api/bags/merge` (store the key per user with its reply), because the next sign-in re-posts an unconfirmed merge with the same key |
| S2 | Native falls back to `http://localhost:3000` when `EXPO_PUBLIC_APP_URL` is unset | medium | Fixed. `app.config.ts` refuses a production EAS build unless the URL is `https://` |
| S3 | Sign-up can reveal that an address has an account (`USER_ALREADY_EXISTS`) | medium | Open for W4a: with `requireEmailVerification` on, Better Auth answers sign-up for an existing address with the same success; the client copy follows whatever code arrives |
| S4 | Native passkey options went to the platform sheet unchecked | medium | Fixed. The adapter refuses options whose `rpId` (or `rp.id`) is not `EXPO_PUBLIC_PASSKEY_RP_ID` or that carry no challenge |
| S5 | A sign-out that fails offline leaves the server session valid | medium | Open. The local token is always dropped; revoking later needs the old token kept for a retry, which W4c's session list (sign out other devices) covers |
| S6 | Keychain items outlive an app reinstall | low | Open, low: the token is `WHEN_UNLOCKED_THIS_DEVICE_ONLY` and expires with the session |
| S7 | The reset token sits in the URL | low | Fixed on web: the screen reads it once and removes it from the address bar and history |
| S8 | Apple's `fullName` is unsigned client data | low | Server note for W4a: treat it as display-only |
| S9 | The Google redirect is a custom scheme another app could claim | low | Accepted: PKCE S256 and `state` make an intercepted code useless |
| S10 | `/payload-api/bags/merge` is outside Better Auth's origin check | server note | Open for W4a |

### Accessibility (`ecc:a11y-architect`)

| # | Finding | Severity | Outcome |
| --- | --- | --- | --- |
| A1 | Text links drew their focus ring on an inner element the anchor never focuses | high | Fixed with `in-focus-visible:` on the inner element |
| A2 | A busy button became `disabled` on web, which dropped keyboard focus to the page | high | Fixed for the account screens' `ActionButton`: web gets `aria-disabled` and `aria-busy` only. The kit's `AuthProviderButton` keeps the old behaviour (open, kit owner) |
| A3 | Field errors and hints are not tied to the field (`aria-describedby`), and native drops `aria-invalid` | medium | Open, kit owner (`packages/ui/TextField.tsx`) |
| A4 | Focus stayed on the button after a failed check | medium | Fixed. Each form focuses its first invalid field; `TextField` now forwards a caller's `ref` |
| A5 | "Send the link again" unmounted after sending, losing focus | medium | Fixed. It stays, marked unavailable |
| A6 | Banners inserted together with their text are often not announced | medium | Fixed with a `LiveStatus` region that stays mounted; forgot-password keeps one section instead of swapping it |
| A7 | The loading skeleton was a status with `aria-busy` and no text | medium | Fixed: visually hidden text on web, no `aria-busy` |
| A8 | The field focus state is a colour change only in light | medium | Open, kit owner |
| A9 | Web email fields render `type="text"` and sit outside a `<form>` | medium | Partly fixed: `keyboardType="email-address"` now renders `type="email"`. Wrapping fields in a `<form>` with `name`s is open for the kit |
| A10 | Labels have no `htmlFor` | low | Open, kit owner |
| A11 | `testID` reuses the visible label | low | Open, kit owner |
| A12 | The `AuthProviderButton` spinner has no colour token | low | Open, kit owner |

### Found while building (not from the reviewers)

- The kit Button's `cta` variant draws the old orange-500 face with the W1 `on-cta` linen label, which breaks "no white on orange" (`docs/design/CONTRAST.md`). The contrast row "cta button label" measures `on-cta` on the `cta` token (sage), not on the face the Button draws. The account screens use `ActionButton` on the measured tokens instead. Open for the kit owner.
- Android passkeys: Credential Manager reports an `android:apk-key-hash:` origin, not `https://<rpId>`. Open for W4a: the passkey plugin's `origin` must list it, or native Android passkey sign-in fails verification.

### Devin and Codex on PR #58 (head `620653c`)

| Thread | Finding | Outcome |
| --- | --- | --- |
| Codex P1, `use-guest-bag-merge.ts` | A retry during backoff could send one person's bag under the next person's session | Fixed. Every attempt checks the session it started under (`stillCurrent`); a change ends the run as `cancelled` |
| Codex P2, `use-guest-bag-merge.ts` | Edits made while the merge was in flight were overwritten by the reply | Fixed. `bagAfterMerge` lays lines added or changed during the request over the account bag. A line removed during the request comes back from the server bag (the server has it) |
| Codex P2, `guest-bag-merge.ts` | Signing in with an empty bag left it ownerless, so later pieces could merge into the next person's bag | Fixed. An empty guest bag is claimed by the person who signs in (`claim`) |
| Devin, `guest-bag-merge.ts` | A 2xx with an unreadable body erased the guest bag | Fixed. It counts as merged with `bag: null`, and the current lines stay as the account bag: no erase, no second post |
| Devin, `social-sign-in.native.ts` | On Android the Google redirect also reached Expo Router, which showed its unmatched screen | Fixed. `apps/mobile/app/+native-intent.tsx` sends `oauthredirect` to `/account` |
| Devin, `SignInScreen.tsx` | On native, sign-in reached from "Check your email" popped back to that screen | Fixed. `useLeaveToAccount` calls `router.dismissTo('/account')` on native and `replace` on web |
| Devin, `createAuth.ts` | A failed native sign-out could leave a session cookie in React Native's cookie jar | Fixed. Native requests use `credentials: 'omit'`; the bearer token is the only credential |
| Devin, `guest-bag-merge.ts` | Bag retries cross account boundaries | Fixed with the Codex P1 change |
| Devin (head `019223f`), `createAuth.ts` | Native passkey verification lacked the challenge cookie the passkey plugin sets on the options reply, since native sends no cookies | Fixed. The options reply's cookies are carried by hand to the matching verification request only; session cookies stay off. Test: "native passkey carries the challenge cookie from the options reply to verification". On device: NOT VERIFIED (`DEVICES.md`) |
