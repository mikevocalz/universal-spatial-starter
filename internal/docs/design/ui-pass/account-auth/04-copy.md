# Auth group: copy

Fallback for `design:ux-copy` (not loaded): Podmajersky and Yifrah. All strings in `packages/app/copy/account.ts`; none changed in this pass. Voice check: sentence case, no exclamation marks, no banned words; every error names the fix.

| Key | String |
|---|---|
| `signInCopy.title` / `.heading` | Sign in / Sign in with email |
| `.emailLabel` / `.passwordLabel` | Email address / Password |
| `.submit` / `.submitting` | Sign in / Signing in |
| `.forgot` | Forgot your password? |
| `.noAccount` + `.createAccount` | No account yet? Create one |
| `.otherWays` | Other ways to sign in |
| `signUpCopy.title` / `.heading` / `.body` | Create an account / Your details / We will send a link to confirm your email address. |
| `.nameLabel` / `.nameHint` | Your name / How we address you on orders and in the showroom. |
| `.passwordHint(min)` | At least {min} characters. A short sentence works well. |
| `.submit` / `.submitting` | Create account / Creating your account |
| `.haveAccount` + `.signIn` | Already have an account? Sign in |
| `verifyEmailCopy.title` / `.heading` | Check your email / One more step |
| `.body(email)` / `.bodyNoEmail` | We sent a link to {email}. Open it on this device or any other to confirm your address, then sign in. / We sent you a link. … |
| `.resend` / `.resent` | Send the link again / Sent. The link works for one hour. |
| `.signIn` / `.wrongAddress` | Go to sign in / Wrong address? Create the account again with the right one. |
| `forgotPasswordCopy.title` / `.heading` / `.body` | Reset password / Reset your password / Enter the email address on your account and we will send a link to choose a new password. |
| `.submit` / `.submitting` | Send the link / Sending |
| `.sentHeading` / `.sentBody(email)` | Check your email / If {email} has an ATELIER account, a reset link is on its way. It works for one hour. |
| `.backToSignIn` | Back to sign in |
| `resetPasswordCopy.title` / `.heading` | New password / Choose a new password |
| `.passwordLabel` / `.passwordHint(min)` / `.confirmLabel` | New password / At least {min} characters. / Type it again |
| `.mismatch` | The two passwords are different. |
| `.submit` / `.submitting` | Save new password / Saving |
| `.doneHeading` / `.doneBody` | Password changed / Sign in with your new password. Other devices stay signed out until they sign in again. |
| `.missingToken` / `.requestAgain` | This page needs the link from your reset email. Ask for a new one. / Send a new link |
| `fieldCopy.*` | Enter your email address. / That email address is missing something. Check for the @ and the part after it. / Enter your password. / Use at least {min} characters. / Use 128 characters or fewer. / Enter your name. |
| `authErrorCopy.*` | 15 codes, listed in the module; INVALID_EMAIL_OR_PASSWORD never reveals whether the account exists |

Finding: `signInCopy.title` "Sign in" and `signInCopy.heading` "Sign in with email" sit one above the other on web; acceptable, since the heading names the method. No change.
