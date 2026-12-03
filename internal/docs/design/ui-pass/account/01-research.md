# /account: research notes

Method: `design:user-research` was not loaded for this screen; the fallback is Erika Hall, *Just Enough Research*, and NN/g's account-page guidance, applied to what the screen already knows (the copy deck in `packages/app/copy/account.ts`, the Mobbin sheets). No interviews were run in this pass; everything below is a stated assumption, not a finding.

## Who arrives here

1. A first-time buyer who tapped Account from the masthead or tab bar. They want to know whether they need an account to buy (they do not; the bag works signed out) and how quickly they can make one.
2. A returning customer on a new device who wants their saved rooms and orders back. The fastest path is a passkey or a provider they already use.
3. A signed-in customer checking that an order email will reach them (email confirmed or not), adding a passkey, or signing out of a shared device.
4. Anyone, signed in or out, who wants to change the analytics choice. The privacy row is shown in both states for that reason.

## Assumptions to check later

| Assumption | How to check |
|---|---|
| Passkey first is right for a $3,000 purchase audience on phones | Sign-in method share from analytics once accounts open (W5); NOT VERIFIED today |
| "Your bag is safe on this device" is enough reassurance on a failed session read | Support tickets about lost bags after sign-in failures |
| Two rows (Membership, Analytics and privacy) are the whole index for v1 | Orders and returns live on their own routes today; revisit when /orders joins the account index |

## What the screen must never do

- Show the sign-in chooser when the session read failed: "no session" and "could not check" are different sentences (the danger `Banner` with Try again).
- Say whether an address has an account.
- Put an offer or a second filled button next to the sign-in methods.
