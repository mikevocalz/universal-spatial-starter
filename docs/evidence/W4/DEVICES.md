# W4a device evidence

No simulator, emulator or device was run for this PR (devices come last in the ATELIER program). W4a ships no screen; the sign-in screens are W4b's.

| Check | Status |
| --- | --- |
| Native sign-in by email through the bearer plugin | Server side VERIFIED by `integration.test.ts` with the native `Origin` (`spatialstarter://`) and `Authorization: Bearer`; on a device NOT VERIFIED (W4b) |
| Passkey registration and sign-in | NOT VERIFIED: needs a browser or device ceremony. The endpoints are mounted (`@better-auth/passkey` 1.7.29) |
| Sign in with Apple, web and native sheet | NOT VERIFIED: no client id; configured from env placeholders only |
| Sign in with Google, web and native | NOT VERIFIED: no client id; configured from env placeholders only |
| Resend delivery of verification and reset mail | NOT VERIFIED: no API key; with none set, those flows stay off by design |
| Bunny upload, replace and delete | NOT VERIFIED: no zone; production refuses to start without one (`env.test.ts`) |
