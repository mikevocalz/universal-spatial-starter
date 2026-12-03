# /account/privacy: copy

All strings in `packages/app/copy/privacy.ts` (`privacyCopy`); unchanged. Voice check passes (sentence case, no exclamation marks, no banned words).

| Key | String |
|---|---|
| `title` | Analytics and privacy |
| `intro` | Usage data is off until you turn it on, and you can turn it off at any time. It goes to PostHog, our analytics provider. |
| `toggle` | Share usage data |
| `stateOn` / `stateOff` | On. Usage data from this device is sent to PostHog. / Off. Nothing is sent from this device. |
| `stateStarting` / `stateUnavailable` | Checking your choice / Analytics is not set up in this build, so nothing is sent whatever you choose. |
| `collectedHeading` + `collected[6]` | What's collected when it's on: screens and pages; pieces, materials, bag with prices; searches up to 64 characters with emails and phone numbers removed; device type, OS, app version, language; approximate location; a random device ID and the account ID |
| `neverHeading` + `neverCollected[3]` | Never collected: passwords, card and payment details; name, email, phone, delivery address; camera frames or room photos |
| `replayHeading` / `replayBody` | Session recordings / On the web, with usage data on, we may record how pages are used… The app does not record sessions. |
