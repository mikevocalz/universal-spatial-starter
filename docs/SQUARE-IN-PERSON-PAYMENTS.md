# Square in-person payments: Terminal, Mobile Payments SDK and the card form

This page covers the device side of the Square point of sale: Square Terminal pairing and webhooks, the Mobile Payments SDK module for card readers and Tap to Pay, the Web Payments SDK card form, and `@acme/square-pos`, the one `takePayment` call the register uses. The checkout itself (carts, tenders, the Square order, verification, the Medusa order, refunds) is the point of sale in `apps/medusa/src/modules/square-sync/pos.ts`, described by the contract in `packages/commerce/square-pos/contract.ts`.

Test results and their labels (mocked, real Postgres, Square Sandbox, hardware) are in [the evidence file](evidence/SQUARE-NATIVE-POS-ADAPTERS/EVIDENCE.md). Nothing here has run on a physical Terminal, reader or phone.

## Status

| Method (`takePayment`) | How the card is taken | Status |
|---|---|---|
| `terminal` | A paired Square Terminal; the server sends a Terminal checkout (`terminal` tender) | Works against Square's Sandbox Terminal test devices. No physical Terminal tested. |
| `web_card` | Square's card fields in the browser; the server charges the one-time token (`card` tender) | Works against Square Sandbox test nonces through the POS checkout. |
| `reader` | Square Reader or Stand through the Mobile Payments SDK (`mobile_payments_sdk` tender) | Module compiles for iOS and Android. Signs in when the register opens, with a 24-hour device token (see below). Physical readers do not work in Sandbox, and no reader or phone has been tested. |
| `tap_to_pay` | Tap to Pay on iPhone or Android through the Mobile Payments SDK | Same as `reader`, plus the device checks in the table further down. |

A sale is paid only when the server says so. `takePayment` returns `paid` only for a checkout the server moved to `paid` or `completed`, which happens after it read the order and payment back from Square. A Terminal webhook, a checkout status or the SDK's success callback never settles a sale by itself.

## Square Terminal

- **Pairing.** `POST /admin/square-pos/devices/codes` (role `manage_staff`, Square permission `DEVICE_CREDENTIAL_MANAGEMENT`, https://developer.squareup.com/reference/square/devices-api/create-device-code) creates a Terminal API pairing code for a location. Staff type the code on the Terminal. The code comes back once with `Cache-Control: no-store` and is never stored. `GET /admin/square-pos/devices/codes` lists codes and their status without the codes. `GET /admin/square-pos/devices` lists paired devices.
- **Taking the payment.** A checkout with a `terminal` tender sends a Terminal checkout to the device. `POST /admin/square-pos/checkouts/:id/verify` re-reads it from Square and settles it after reading the payment back.
- **Webhooks.** `terminal.checkout.created/updated` and `terminal.refund.created/updated` arrive on the signed sync webhook (`POST /hooks/square-sync`), go into the same durable inbox, and are applied once per event id. The handler only uses the Terminal checkout or refund id from the body: it reads the object from Square again before changing anything. A Terminal checkout that Square canceled ends the sale `canceled` with `terminal_canceled`, `terminal_buyer_canceled` or `terminal_timed_out`.
- **Missed webhooks.** The `process-square-sync` job re-reads Terminal checkouts still awaiting payment and pending Terminal refunds after 30 seconds without a change, and then creates the Medusa order for any sale it found paid.
- **Interac refunds.** `POST /admin/square-pos/checkouts/:id/refunds` with `device_id` sends a Terminal refund (https://developer.squareup.com/reference/square/terminal-api/create-terminal-refund). Square supports this only for Interac debit cards in Canada, so the route accepts it only for a Terminal sale in CAD. The refund counts against the sale at once, reaches the Medusa order only when Square reports it completed, and gives its amount back if the buyer cancels it on the device. Every other refund uses the Refunds API.
- **Permissions.** The `payments_terminal` capability needs `ORDERS_WRITE`, `PAYMENTS_READ`, `PAYMENTS_WRITE`, `DEVICES_READ` and `DEVICE_CREDENTIAL_MANAGEMENT`.

Square Sandbox Terminal test devices (https://developer.squareup.com/docs/devtools/sandbox/testing): `9fa747a2-25ff-48ee-b078-04381f7c828f` approves up to 25 USD, `841100b9-ee60-4537-9bcf-e30b2ba5e215` is a buyer cancel, `0a956d49-619a-4530-8e5e-8eac603ffc5e` times out, `da40d603-c2ea-4a65-8cfd-f42e36dab0c7` is an offline Terminal.

## Mobile Payments SDK (readers and Tap to Pay)

`apps/mobile/modules/square-mobile-payments` is a local Expo module (Swift and Kotlin) around Square's official SDK, set up by `apps/mobile/plugins/withSquareMobilePayments.js`. The choice of Expo Modules over Nitro is recorded in [ADR 0004](adr/0004-expo-module-or-nitro-per-seam.md). Facts below were checked on 2026-12-03.

| | iOS | Android |
|---|---|---|
| SDK | `SquareMobilePaymentsSDK` 2.6.0 (CocoaPods). 2.7.0 needs iOS 17.1 and the app supports 16.4, see [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md) | `com.squareup.sdk:mobile-payments-sdk` 2.7.0 from `https://sdk.squareup.com/public/android/` |
| Minimum OS | iOS 16.0 (2.6.0 podspec) | minSdk 28; 2.7.0 needs compileSdk 37 and AGP 9.1+, which React Native 0.88 uses |
| What the plugin sets | Bluetooth, location and microphone usage strings (an existing string is kept); `SquareApplicationID` in Info.plist; the SDK's `setup` Run Script phase after the frameworks are embedded, with user script sandboxing off | Square's Maven repository; the application id as manifest meta-data; the SDK's `android.hardware.microphone` feature made optional so the Play Store keeps listing the app on devices without one |
| Start-up | `MobilePaymentsSDK.initialize` from an `ExpoAppDelegateSubscriber` | `MobilePaymentsSdk.initialize` from an `ApplicationLifecycleListener` |
| Tap to Pay | iPhone (not iPad), iOS 16.7+, Apple's `com.apple.developer.proximity-reader.payment.acceptance` entitlement, SDK signed in, `tapToPaySettings.isDeviceCapable`, Apple account linked | Android 9+ phone (not a tablet), NFC, SDK signed in, `tapToPaySettings.isDeviceCapable()` |
| Sandbox | Physical readers do not work in the Sandbox; only Square's mock reader, which this build does not link | Same |

The application id is public (Square's browser and mobile SDKs are initialized with it). The plugin reads `SQUARE_APPLICATION_ID` at prebuild; without it the SDK is not started and both methods report `application_id_missing`. The Tap to Pay entitlement is added only with `SQUARE_TAP_TO_PAY_IPHONE=true` at prebuild, because Apple grants it to a team on request and a build that claims it without the grant fails to sign. The Square Stand and reader accessory protocols (`squareStand: true`) stay off by default because Apple reviews external accessory protocols under MFi.

Square supports production payments for sellers in the US, Canada, the UK and Australia, and every Square Reader and Square Stand model. Sources: https://developer.squareup.com/docs/mobile-payments-sdk, https://developer.squareup.com/docs/mobile-payments-sdk/ios, https://developer.squareup.com/docs/mobile-payments-sdk/ios/tap-to-pay, https://developer.squareup.com/docs/mobile-payments-sdk/android, https://developer.squareup.com/docs/mobile-payments-sdk/android/tap-to-pay, https://github.com/square/mobile-payments-sdk-ios (podspecs at tags 2.6.0 and 2.7.0), https://github.com/square/mobile-payments-sdk-android.

### How a staff device signs in

The SDK signs in with an OAuth access token and a location id (`authorize(withAccessToken:locationID:)` on iOS, `authorize(accessToken, locationId)` on Android); the Reader SDK's `POST /mobile/authorization-code` is retired. The device never gets the merchant's full-scope token or the refresh token.

1. When the register opens, `pos.openRegister(squareLocationId)` calls `POST /admin/square-pos/devices/mobile-credential`. Medusa answers only a `cashier` or `manager` at that location with a register session open there (another organization's location is 404, no open register is 409 `register_closed`), with `Cache-Control: no-store`.
2. Medusa asks Payload's Square host (`POST /payload-api/square/device-token`, the same `SQUARE_SERVICE_SECRET` bearer as the access-token route). The host refuses unless the stored grant holds `MERCHANT_PROFILE_READ`, `PAYMENTS_WRITE` and `PAYMENTS_WRITE_IN_PERSON`, then calls ObtainToken with `grant_type: refresh_token`, `short_lived: true` and those three `scopes` (https://developer.squareup.com/reference/square/o-auth-api/obtain-token). Square returns a token that expires in 24 hours and holds the intersection of the requested and granted scopes; the host checks both with the token status call before answering.
3. The facade hands the token to the SDK and keeps only the location and expiry. `closeRegister()`, `signOut()` and the expiry time each sign the SDK out.

Minting leaves the server's grant alone. With the code flow the refresh token is multi-use and comes back unchanged, and one refresh token can back several active access tokens (https://developer.squareup.com/docs/oauth-api/overview), so the stored token and refresh token stay valid. Neither Medusa nor Payload logs, caches or stores the device token; the audit row `pos.mobile_credential.issued` records the register session and expiry only.

The merchant must have approved `PAYMENTS_WRITE_IN_PERSON` (add it to `SQUARE_ALLOWED_SCOPES` and reconnect); until then the route answers 409 `missing_permission` and the `payments_mobile_sdk` capability reports `missing_scopes`.

## Web Payments SDK

`mountSquareCardForm(container, { applicationId, locationId })` from `@acme/square-pos/device` loads `https://sandbox.web.squarecdn.com/v1/square.js` and attaches Square's card fields, which render in Square's own iframe. The application and location ids come from `GET /admin/square-pos/capabilities` (`web_payments`). Production application ids are refused while Square runs in Sandbox only.

## `@acme/square-pos`

```ts
import { createMedusaPosClient, createSquarePos } from '@acme/square-pos';
import { createDevice } from '@acme/square-pos/device';

const pos = createSquarePos({ client: createMedusaPosClient({ baseUrl, headers }), device: createDevice() });
await pos.openRegister(squareLocationId); // readers and Tap to Pay: signs the SDK in; pos.closeRegister() and pos.signOut() sign it out
const report = await pos.capabilities(squareLocationId); // per method: available, or unsupported with a reason and staff copy
const result = await pos.takePayment({ cartId, squareLocationId, method: 'terminal', deviceId, idempotencyKey });
// result.status: 'paid' | 'pending' | 'canceled' | 'declined' | 'unsupported' | 'error'
```

`@acme/square-pos/device` resolves to the Mobile Payments SDK module on iOS and Android and to the Web Payments SDK in a browser. A method is offered only when the server capability and the device both allow it.

## Running the checks

```sh
pnpm --filter @acme/square-pos test             # facade, mocked
pnpm --filter mobile test                        # includes the config plugin tests
pnpm --filter medusa test                        # unit; with DB_HOST also the Postgres suites (square-terminal.spec.ts and others)
DB_HOST=localhost DB_PORT=5432 DB_USERNAME=postgres \
  pnpm --filter medusa test:square-sandbox       # Square Sandbox, reads the Keychain service square-sandbox
```
