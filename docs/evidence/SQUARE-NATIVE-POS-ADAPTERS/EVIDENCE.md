# Square native and device payment adapters: evidence (2026-12-03)

Branch `feat/square-native-pos-adapters`, based on `feat/medusa-complete-square-pos-sync` (PR #128, merged in at `2276a1ef`), whose point of sale owns the checkout. This branch adds the Mobile Payments SDK module, its config plugin, the `@acme/square-pos` facade, and four Terminal pieces on top of #128's routes and tables. Description: [SQUARE-IN-PERSON-PAYMENTS.md](../../SQUARE-IN-PERSON-PAYMENTS.md).

Every result below carries its label: **mocked** (test doubles, no Square), **real Postgres** (a real Medusa on a throwaway database, Square replaced by `integration-tests/square-fake.ts`), **Square Sandbox** (Square's Sandbox API with the Sandbox seller's token from the Keychain; Terminal checkouts use Square's simulated test devices), **build** (compiler output), **hardware** (none).

## Results

| Check | Command | Result | Label |
|---|---|---|---|
| Facade: takePayment, capability gate, Medusa client, native and web device sides | `node --test 'src/**/*.test.ts'` in `packages/square-pos` | 29 pass, 0 fail | mocked |
| Config plugin: Info.plist, entitlement, Maven repository, manifest, application id check | `node --test plugins/*.test.cjs` in `apps/mobile` | 7 pass, 0 fail (5 new, 2 existing) | mocked |
| Plugin output after `expo prebuild` | Info.plist has `SquareApplicationID`, usage strings and `SquareTapToPayEntitlement = false`; the setup Run Script is the app target's phase after `[CP] Copy Pods Resources`; `ENABLE_USER_SCRIPT_SANDBOXING = NO`; `android/build.gradle` has Square's Maven repository; the manifest has the application id meta-data and `android.hardware.microphone` with `required="false"` | as listed | build |
| Medusa unit specs, all (merged tree) | `TEST_TYPE=unit jest src/__tests__` | 17 suites, 123 pass, 0 fail | mocked |
| Terminal additions on real Postgres (merged tree) | `jest integration-tests/http/square-terminal.spec.ts` | 6 pass, 0 fail | real Postgres |
| #128 point of sale and sync, regression (merged tree) | `jest integration-tests/http/square-pos.spec.ts` and `square-sync.spec.ts` | 8 and 6 pass, 0 fail | real Postgres |
| Square Sandbox suite (merged tree) | `pnpm --filter medusa test:square-sandbox` | 10 pass, 0 fail, including the 5 new Terminal tests. Before merging #128's `5f314d02` and `2276a1ef`, its 3 direct-payment tests failed with 409; the merge fixed them | Square Sandbox |
| Repo gates | `pnpm install --frozen-lockfile`; `pnpm typecheck` and `pnpm lint` on `1d32ea93` | pass; 20/20 tasks each | build |
| iOS module compiles | `xcodebuild -project Pods/Pods.xcodeproj -target SquareMobilePayments -sdk iphonesimulator` after `pod install` (SquareMobilePaymentsSDK 2.6.0) | BUILD SUCCEEDED, no warnings in the module's files | build |
| Android module compiles | `./gradlew :square-mobile-payments:assembleDebug` (mobile-payments-sdk 2.7.0, RN 0.88, AGP from the RN template) | BUILD SUCCESSFUL, no Kotlin warnings in the module's files | build |
| Readers, Tap to Pay, a physical Square Terminal | none | not run | hardware: none available, and device runs come last in this program |

## What the Sandbox showed

- Terminal test device `9fa747a2-25ff-48ee-b078-04381f7c828f`: the checkout waits in `awaiting_payment`, `verify` re-reads it, and the sale completes with one Medusa order; `GetPayment` shows the payment `COMPLETED` on the sale's Square order.
- `841100b9-ee60-4537-9bcf-e30b2ba5e215` ends the sale `canceled` with `terminal_buyer_canceled`; `0a956d49-619a-4530-8e5e-8eac603ffc5e` ends it `canceled` with `terminal_timed_out`. No Medusa order is created.
- A Terminal sale nobody verifies is settled by `process-square-sync`'s Terminal pass, the path a lost webhook takes.
- `CreateDeviceCode` returns an `UNPAIRED` code for the Sandbox location, and the list route shows it without the code.
- Interac Terminal refunds cannot succeed here: the Sandbox seller is a US (USD) location and Square supports Terminal refunds for Interac debit in Canada only. The Sandbox answers `CreateTerminalRefund` for a USD Terminal payment with a 4xx, and `GetTerminalRefund` / `CancelTerminalRefund` for an unknown id with 404. The success path is covered on real Postgres with the recorded double only.

## Request shapes checked against Square's 2026-11-18 reference

- `POST /v2/devices/codes`, permission `DEVICE_CREDENTIAL_MANAGEMENT`, body `idempotency_key` and `device_code { name, location_id, product_type }`: https://developer.squareup.com/reference/square/devices-api/create-device-code. The Devices API changelog's last change is 2025-09-24 (device type `HANDHELD`, MAC addresses), nothing for device codes.
- `POST /v2/terminals/refunds` (`PAYMENTS_WRITE`), `GET /v2/terminals/refunds/{id}` (`PAYMENTS_READ`), `POST /v2/terminals/refunds/{id}/cancel`: https://developer.squareup.com/reference/square/terminal-api/create-terminal-refund and https://developer.squareup.com/reference/square/terminal-api/get-terminal-refund. The 2026 Terminal and Payments changelogs (2026-01-22 surcharges, 2026-05-20 fee allocations, wallet type, e-money) add fields and change none this code reads.
- `terminal.checkout.updated` carries the checkout at `data.object.checkout`: https://developer.squareup.com/reference/square/terminal-api/webhooks/terminal.checkout.updated. Only its `id`, `status` and `updated_at` are read.

## Mobile Payments SDK facts (checked 2026-12-03)

iOS 2.7.0 (2026-10-23) needs iOS 17.1; 2.6.0 needs 16.0 (podspecs at both tags in https://github.com/square/mobile-payments-sdk-ios). Android 2.7.0 (2026-10-29): minSdk 28, compileSdk 37, AGP 9.1+ (https://developer.squareup.com/docs/mobile-payments-sdk/android, Maven metadata at https://sdk.squareup.com/public/android/). Authorization takes an OAuth access token and a location id; `POST /mobile/authorization-code` is for the retired Reader SDK (https://developer.squareup.com/reference/square/mobile-authorization-api/create-mobile-authorization-code). Tap to Pay on iPhone: iPhone XS or later, iOS 16.7+, Apple's `com.apple.developer.proximity-reader.payment.acceptance` entitlement (https://developer.squareup.com/docs/mobile-payments-sdk/ios/tap-to-pay). Tap to Pay on Android: Android 9+ phone, `tapToPaySettings.isDeviceCapable()` after authorization (https://developer.squareup.com/docs/mobile-payments-sdk/android/tap-to-pay). Physical readers do not work in the Sandbox. Production payments: US, Canada, UK, Australia (https://developer.squareup.com/docs/mobile-payments-sdk). The Android 2.7.0 AAR's manifest declares `android.hardware.microphone` as required, which the plugin overrides to optional.

## Open

- Readers and Tap to Pay sign in when the register opens, with a 24-hour token scoped to `MERCHANT_PROFILE_READ`, `PAYMENTS_WRITE` and `PAYMENTS_WRITE_IN_PERSON`; see the page above. Square Sandbox, merchant connected through OAuth (2026-12-04, merchant `MLBMVNZ0YY4R1`, organization `square-acceptance`): `packages/payload/src/square-host/device-token.sandbox.test.ts` passed 1/1. The device-token route answered 200 with no-store; Square's token status call reported exactly `MERCHANT_PROFILE_READ`, `PAYMENTS_WRITE` and `PAYMENTS_WRITE_IN_PERSON` and an expiry about 24 hours out; and the server's own access token still validated after the mint. The Square host ran from this branch on `http://localhost:3010`, so the call did not go through the ngrok tunnel.
- No hardware run: a paired Square Terminal, a Square Reader, an iPhone with the Tap to Pay entitlement, an NFC Android phone.
- The full app (`xcodebuild` of the app scheme, `assembleMobileDebug`) was not built on this branch; only the module targets with all their dependencies.
