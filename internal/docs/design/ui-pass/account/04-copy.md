# /account: copy

Fallback for `design:ux-copy` (not loaded): Torrey Podmajersky's voice chart and Kinneret Yifrah's microcopy checks. Voice: short, concrete, sentence case, no exclamation marks, no "elevate", "seamless" or "curated". Every string lives in `packages/app/copy/account.ts` (`accountCopy`) or `membership-entry.ts`; no string was changed in this pass.

| Key | String | Kind |
|---|---|---|
| `accountCopy.title` | Account | page title |
| `signedOutHeading` | Sign in to ATELIER | heading |
| `signedOutBody` | Your account keeps your orders, delivery addresses and saved rooms. Anything in your bag comes with you when you sign in. | body |
| `passkey` / `apple` / `google` / `email` | Sign in with a passkey / with Apple / with Google / with email | actions |
| `noAccount` + `createAccount` | New to ATELIER? Create an account | link |
| `providerFailed` | That sign-in did not finish. Try again, or use another way to sign in. | error |
| `loading` | Checking your account | loading (announced) |
| `sessionFailedTitle` / `sessionFailedBody` | We could not reach your account / Check your connection, then try again. Your bag is safe on this device. | error |
| `retry` | Try again | action |
| `signedInHeading(name)` | Hello, {name} / Your account | heading |
| `signedInAs`, `verifiedLabel` | Signed in as / Email confirmed | labels |
| `unverifiedTitle`, `unverifiedBody(email)` | Confirm your email address / We sent a link to {email}. Open it to confirm the address; until then we cannot send order updates there. | notice |
| `resendVerification`, `resent` | Send the link again / Sent. The link works for one hour. | action, confirmation |
| `verifiedBanner` | Your email address is confirmed. | confirmation |
| `passkeysHeading`, `passkeysBody` | Passkeys / A passkey signs you in with Face ID, Touch ID, your fingerprint or your device PIN. There is no password to remember. | heading, body |
| `passkeysNone`, `passkeysCount(n)`, `passkeysUnreadable` | No passkey on this account yet. / 1 passkey on this account. / We could not load your passkeys just now. | status |
| `addPasskey`, `passkeyAdded`, `passkeyUnsupported` | Add a passkey / Passkey added. Next time, sign in with it. / This device cannot make passkeys for ATELIER yet. You can add one from the website. | action, confirmation, permission |
| `signOut`, `signOutBody`, `signingOut` | Sign out / Signing out empties the bag on this device. Your account keeps a copy. / Signing out | heading/action, body, loading |
| `privacyRow`, `privacyRowNote` | Analytics and privacy / Choose whether usage data is shared, and see what it covers. | row |
| `membershipEntryCopy.rowLabel`, `.planName` | Membership / Studio+ | row |

Checked against the voice rules: all pass. Error strings name what happened and the next step.
