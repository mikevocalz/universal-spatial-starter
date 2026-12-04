// Staff-facing copy for every reason code the server, the SDKs and this
// package produce. Each line says what happened and, where staff can act, what
// to do. Unknown codes fall back to a generic line that keeps the code visible.

const MESSAGES: Record<string, string> = {
  // Server: connection and setup
  not_connected: 'This Square connection is not active. Reconnect Square in Integrations.',
  location_not_mapped: 'This Square location is not set up for payments. Select it in the Square settings.',
  square_api_unavailable: 'The server cannot reach Square with this connection yet. Ask an admin to finish the Square setup.',
  application_id_missing: 'The Square application id is not configured for this build.',
  device_credential_not_issued:
    "Card readers and Tap to Pay need Square's mobile SDK to sign in with the merchant's access token, and this server does not send that token to devices. Use a Square Terminal instead.",
  order_has_payment: 'This order already has a Square payment in progress or paid.',
  device_required: 'Choose the Square Terminal that takes this payment.',
  // Server: @acme/commerce/square-pos error codes and capability reasons
  missing_scopes: 'The merchant has not granted Square the permission this needs. Reconnect Square and approve it.',
  missing_permission: 'The merchant has not granted Square the permission this needs. Reconnect Square and approve it.',
  not_configured: 'This payment method is not set up on the server.',
  no_device: 'No Square Terminal is paired with this location. Pair one first.',
  sandbox_only: 'This works in the Square Sandbox only.',
  square_unavailable: 'Square did not answer. Try again; nothing is charged twice.',
  payment_declined: 'Square declined the payment. Try another card or method.',
  conflict: 'This cart is already paid or has a payment in progress.',
  out_of_stock: 'An item in the cart is out of stock.',
  forbidden: 'Your POS role does not allow this.',
  register_closed: 'Open the register first.',
  invalid_input: 'The payment request was not valid.',
  not_found: 'That checkout or location was not found.',
  unsupported: 'This payment method is not available here.',
  terminal_canceled: 'The payment was canceled on the Square Terminal.',
  // Device: SDK and hardware
  sdk_not_initialized: "Square's mobile SDK did not start on this device. Rebuild the app with the Square application id set.",
  sdk_not_authorized: "Square's mobile SDK is not signed in on this device.",
  sandbox_has_no_physical_readers: 'Square Sandbox does not accept physical card readers. Test with a Square Terminal test device instead.',
  not_an_iphone: 'Tap to Pay on iPhone runs on iPhone only.',
  ios_version_too_old: 'Tap to Pay on iPhone needs iOS 16.7 or later.',
  entitlement_missing: "This build does not have Apple's Tap to Pay on iPhone entitlement.",
  device_not_capable: 'This device cannot take Tap to Pay payments.',
  apple_account_not_linked: 'Link an Apple account for Tap to Pay on iPhone in the reader settings first.',
  apple_account_check_failed: 'Could not check the Apple account for Tap to Pay. Try again.',
  android_version_too_old: 'Tap to Pay on Android needs Android 9 or later.',
  no_nfc: 'This phone has no NFC, which Tap to Pay needs.',
  not_a_phone: 'Tap to Pay on Android runs on phones only, not tablets.',
  native_module_missing: 'This build does not include the Square payments module. Use a development build.',
  not_on_web: 'Card readers and Tap to Pay work in the iOS and Android apps, not in a browser.',
  web_only: 'Typed card payments work in the browser only.',
  card_form_required: 'Show the card form before taking a typed card payment.',
  platform_not_supported: 'Square in-person payments are not available on this platform.',
  // Payment outcomes
  checkout_canceled: 'The payment was canceled on the Square Terminal.',
  checkout_buyer_canceled: 'The buyer canceled the payment on the Square Terminal.',
  checkout_seller_canceled: 'The payment was canceled from the register.',
  checkout_timed_out: 'The Square Terminal timed out waiting for the card.',
  checkout_not_created: 'Square did not create the Terminal checkout. Check that the Terminal is paired and online.',
  checkout_payment_count: 'The Terminal reported more than one payment for this checkout. Check it in the Square Dashboard.',
  canceled_by_staff: 'The payment was canceled.',
  sdk_canceled: 'The payment was canceled on the device.',
  payment_failed: 'Square declined the payment.',
  payment_canceled: 'Square canceled the payment.',
  payment_approved: 'Square approved the card but has not completed the payment yet.',
  payment_pending: 'Square has not finished the payment yet.',
  amount_mismatch: "The payment amount does not match this sale, so it was not accepted. Check it in the Square Dashboard.",
  location_mismatch: 'The payment was taken at another Square location, so it was not accepted.',
  reference_mismatch: 'The payment does not belong to this sale, so it was not accepted.',
  checkout_mismatch: 'The payment belongs to a different Terminal checkout, so it was not accepted.',
  payment_already_settled: 'That Square payment already settled another sale.',
  offline_payment_not_uploaded: 'The device stored the payment offline. It counts once it uploads and the server confirms it.',
  still_in_progress: 'The payment is still in progress. Check its status again shortly.',
  card_declined: 'The card was declined. Try another card.',
  tokenize_failed: 'The card details could not be read. Check them and try again.',
  request_failed: 'The server could not be reached. Check the connection and try again.',
};

export function reasonMessage(code: string): string {
  return MESSAGES[code] ?? `The payment could not be completed (${code}).`;
}
