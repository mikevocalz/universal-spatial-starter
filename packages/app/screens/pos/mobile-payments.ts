import type { MobilePaymentsPort } from '@acme/commerce/square-pos/register-store';

/**
 * The Square Mobile Payments SDK on this device, or null. The register passes
 * this value to the core store as `mobilePayments`; while it is null the
 * "Card reader" tender reads "Not available on this device" and Tap to Pay is
 * never offered.
 *
 * The native adapter (an Expo module wrapping the Mobile Payments SDK) plugs
 * in here: export its facade, which implements `takePayment` against the
 * Square order the server created and returns Square's payment id, once the
 * device, country and merchant support it. The server still verifies that
 * payment before the sale reads as paid.
 */
export const mobilePayments: MobilePaymentsPort | null = null;
