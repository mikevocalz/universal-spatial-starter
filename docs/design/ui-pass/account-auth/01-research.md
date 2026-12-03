# Auth group: research notes

Fallback for `design:user-research` (not loaded): Erika Hall and NN/g form guidance. No sessions were run; these are assumptions.

## Scenarios

1. Sign in with email on a laptop after a passkey failed on a shared computer. Two fields, one button, a way back to the other methods ("Other ways to sign in").
2. Create an account mid-purchase on a phone. Three fields; the name is explained ("How we address you on orders and in the showroom"); the password rule is visible before submit.
3. Forgot the password. One field; the sent message reads the same whether or not the address has an account, so nobody can probe for accounts.
4. Open the reset link on another device, or after it expired. Without a usable token the screen offers a new link instead of a form that cannot work.
5. Arrive at verify-email after sign-up or after a sign-in refused for an unconfirmed address. Resend is offered only when the address is known.

## Assumptions

| Assumption | Check |
|---|---|
| Field checks on submit (not per keystroke) are calmer and enough | Error-rate per field once analytics opens (W5) |
| A one-hour link lifetime is stated where it matters (resent, sent) | Support tickets on expired links |
| No "show password" toggle is acceptable for v1 | Kit `TextField` has no trailing action slot today; revisit with the kit lane |
