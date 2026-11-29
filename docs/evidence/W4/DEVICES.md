# W4 device evidence

## W4b (auth client, account screens, guest bag merge)

No simulator, emulator or device was run for W4b; the program runs devices in one final pass. Every row below waits for that pass, against a running W4a server. Web was looked at in desktop Chrome only (the sign-in chooser in dark at desktop width, sign-in and sign-up in light at 390 px), against a build with no auth server behind it.

| Check | Platform | Status |
| --- | --- | --- |
| Email sign-up, the verification mail, the link landing on `/account?verified=1` | web, iOS, Android | NOT VERIFIED |
| Email sign-in; wrong password shows the generic message; unconfirmed address goes to "Check your email" | web, iOS, Android | NOT VERIFIED |
| Forgot password, the reset mail, `/account/reset-password?token=` sets a new password; a used link shows the expired message | web (links open on web from every platform) | NOT VERIFIED |
| Passkey enrolment from the account page, then passkey sign-in | web (Chrome, Safari) | NOT VERIFIED |
| Passkey enrolment and sign-in through the platform sheet, with `EXPO_PUBLIC_PASSKEY_RP_ID` set and the domain serving `apple-app-site-association` and `assetlinks.json` | iOS, Android | NOT VERIFIED (needs the domain; Android also needs W4a to accept the `apk-key-hash` origin) |
| Passkey button hidden when `EXPO_PUBLIC_PASSKEY_RP_ID` is empty | iOS, Android | NOT VERIFIED |
| Sign in with Apple: the system sheet, first-time name, returning sign-in | iOS | NOT VERIFIED |
| Sign in with Apple and Google by redirect, returning to `/account` | web | NOT VERIFIED |
| Sign in with Google through the system browser (PKCE), the redirect scheme `dev.spatialstarter.app:/oauthredirect` | iOS, Android | NOT VERIFIED |
| Apple button hidden on Android | Android | NOT VERIFIED |
| The bearer token lands in the Keychain / Keystore and survives an app restart; sign-out removes it | iOS, Android | NOT VERIFIED |
| Guest bag: add pieces signed out, sign in, the bag shows the account bag from the merge reply and the count updates; sign out empties it | web, iOS, Android | NOT VERIFIED |
| Merge offline: sign in with no network to the bag endpoint, the guest bag stays, and the next app start merges it once | iOS, Android | NOT VERIFIED |
| Email keyboard, no auto-capitalisation, and password autofill on the email and password fields | iOS, Android | NOT VERIFIED |
| VoiceOver and TalkBack read each field's label, the error after a failed check, and the "sent" and "added" messages | iOS, Android | NOT VERIFIED |
| Keyboard focus moves to the first invalid field and the focus ring shows on links and buttons | web | NOT VERIFIED |
| Apple and Google marks render on the provider buttons, light and dark | web, iOS, Android | NOT VERIFIED |
| Light and dark on every account screen | web, iOS, Android | NOT VERIFIED (web light and dark seen in Chrome only) |
