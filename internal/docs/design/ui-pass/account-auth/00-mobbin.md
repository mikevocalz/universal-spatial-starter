# Sign-in, sign-up, forgot, reset and verify: Mobbin references

Routes: `/account/sign-in`, `/account/sign-up`, `/account/forgot-password`, `/account/reset-password`, `/account/verify-email`. Screens in `packages/app/screens/account/`.

Source: `docs/design/mobbin/auth.md` (Mobbin MCP `search_screens`, 2026-12-02). Nine adopted, seven refused there; the rows below are the ones this group uses. Structure only.

## Adopted

| App | Platform | Link | What we take | Where it lands |
|---|---|---|---|---|
| WeTransfer | Web | https://mobbin.com/screens/9a4b9c12-6250-4015-8486-af2efbebf804 | One centred column, the form first, "Forgot password" and the sign-up switch as links under it | `AuthPage` column; `TextLink` rows under the submit |
| Shopify | Web | https://mobbin.com/screens/fe50395f-8546-4eff-8c67-f917ebc3c9bd | The result of a reset flow lands as an inline notice, not a separate page | Forgot: success `Banner` replaces the form in the same section; Reset: "Password changed" section with a sign-in link |
| Mintlify | Web | https://mobbin.com/screens/1ad6b7d9-2c14-432f-ac08-3ff4cdea1a4a | Nothing between the last field and the submit | Error message sits directly above a full-width submit; no legal or marketing text |
| Trainline | iOS | https://mobbin.com/screens/37bcf025-8015-4339-b3f4-5e2479e1f7b8 | Password rule shown under the field before submit | `TextField` `hint` "At least N characters" on sign-up and reset |
| Etsy | iOS | https://mobbin.com/screens/0fe3b35a-4979-412f-8106-1443cf022e31 | Guest path stays open: browsing never waits on an account | The bag works signed out; sign-in never gates the shop |

## Refused

| App | Platform | Link | Why |
|---|---|---|---|
| Dollar Shave Club | Web | https://mobbin.com/screens/0b749e44-a0b4-4976-b1f2-6c807238e95d | Two filled buttons on one auth view |
| Airbnb | Web | https://mobbin.com/screens/5614e38f-da64-4bdb-a13f-88b8c397793c | Opt-out marketing and legal text between fields and submit |
| Upwork | Web | https://mobbin.com/screens/72952aae-664d-46bd-809d-b002808865cc | Pre-ticked marketing box (its paired-field layout is fine; ATELIER has three fields, so one column) |
| Rakuten | iOS | https://mobbin.com/screens/15a3452a-e538-4663-bb79-17be9e957e81 | Incentive badge over the form |

## Not adopted yet

H&M's in-place sign-in dialog (https://mobbin.com/screens/ebd36d5b-4614-4112-bcc3-815d32c97ab1) and Mintlify's "Forgot password?" on the password label row need a `FormField` label-row slot and a dialog entry from wishlist and checkout; both are behaviour changes outside this styling pass. Recorded as open in 06-critique.md.
