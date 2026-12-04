// @acme/square-pos: in-person payments through Square behind one contract,
// takePayment(), whose result is `paid` only after the Medusa server settled
// the checkout (@acme/commerce/square-pos) from Square's record of the payment.
// The platform half is a separate entry, `@acme/square-pos/device`, so server
// code and Node tests load no native module.
export { createSquarePos, resultFromCheckout, type DeviceSignIn, type SquarePos, type SquarePosOptions } from './src/take-payment.ts';
export { combineCapabilities, serverCapability } from './src/capabilities.ts';
export { createMedusaPosClient, parseCapabilities, parseCheckout, parseMobileCredential, PosClientError, type FetchLike } from './src/medusa-client.ts';
export { reasonMessage } from './src/reasons.ts';
export type {
  Capability,
  CapabilityReport,
  CardForm,
  DeviceCapabilities,
  DeviceOutcome,
  DeviceSide,
  MobileCredential,
  PaymentMethod,
  PosClient,
  TakePaymentRequest,
  TakePaymentResult,
  TokenizeResult,
} from './src/types.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeSquarePos } from './__treeshake-probe.ts';
