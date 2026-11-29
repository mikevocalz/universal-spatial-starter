# W4 review log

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
