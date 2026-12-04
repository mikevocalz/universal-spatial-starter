# Auth group: handoff

Screens: `SignInScreen`, `SignUpScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`, `VerifyEmailScreen`, all in `AuthPage` + `AuthSection` (`packages/app/screens/account/parts.tsx`). Skill: `design:design-handoff`, loaded.

## Layout

Single column at every width: `max-w-content-measure`, `px-4` (320, 375), `md:px-10` (768 and up), centred at 1024 and 1440. Fold postures follow 375 (folded) and 768 (open). The keyboard-aware scroll keeps the focused field above the keyboard on native. Form stack `gap-5`; links below the form.

## Components

| Part | Kit component | Props |
|---|---|---|
| Fields | `TextField` | `surface="raised"`, `label`, `hint` where a rule exists, `error`, content types and `returnKeyType`; the last field submits on return |
| Form error | `ErrorMessage` | `message` |
| Submit | `ActionButton` → kit `Button` | `solid`, `size="lg"`, `fullWidth`, `loading` while the call runs |
| Resend (verify) | `ActionButton` `look="secondary"` → `outline` | `loading`, `disabled` once sent |
| Notices | `Banner` | success (sent, resent), info (bad or missing reset token) |
| Links | `TextLink` (`LINK_TEXT`, 44 px tall) | prefix text where the copy has one |

## States and the one CTA

| Screen | State | Solid (CTA) |
|---|---|---|
| Sign in | default, field errors, form error, submitting | Sign in |
| Sign in | signed in (any tab) | leaves to Account; no view |
| Sign up | default, errors, submitting | Create account |
| Sign up | success | replaced by verify-email |
| Forgot | default, errors, sending | Send the link |
| Forgot | sent | none (success banner, Back to sign in link) |
| Reset | form, errors, saving | Save new password |
| Reset | missing or stale token | none (info banner, Send a new link) |
| Reset | done | none (Sign in link) |
| Verify | email known | none: Send the link again is outline, the next step is in the inbox |
| Verify | no email in the URL | none (links only) |
| Offline (any) | the call fails with NETWORK: "We could not reach ATELIER. Check your connection, then try again." | the submit stays |

Loading: the submit shows the kit spinner and the "…ing" label, keeps focus and blocks a second press.

## Edge cases

- Reset token: read once from the URL and removed from the address bar on web; the screen keeps the last token it saw (instance store) so the form still works after the URL is cleaned.
- Sign-in never says whether an address has an account.
- Long addresses wrap in the banners; fields scroll horizontally inside the input.
