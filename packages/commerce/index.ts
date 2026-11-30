// @acme/commerce: the provider-neutral storefront and checkout contract, its
// Medusa adapter, and the in-memory demo store
// (docs/adr/0015-commerce-and-stripe-boundary.md). Payment UI is a separate
// entry, `@acme/commerce/payment`, so importing this one pulls in no Stripe code.
export type * from './src/types.ts';
export { CommerceError, isCommerceError, type CommerceErrorCode } from './src/errors.ts';
export { money, fromMajorUnits, minorUnitDigits, zero } from './src/money.ts';
export { MAX_CART_LINES, MAX_LINE_QUANTITY } from './src/validate.ts';
export { readCommerceEnv, type CommerceConfig, type CommerceEnvInput } from './src/env.ts';
export { readStripePublishableKey, type StripeKeyConfig } from './src/stripe-key.ts';
export { createCommerce, type CommerceErrorHook, type CreateCommerceOptions } from './src/create.ts';
export { createMemoryCommerce, DEMO_CATALOG, type DemoProduct, type MemoryCommerce, type MemoryCommerceOptions } from './src/memory.ts';
export { createMedusaCommerce, MEDUSA_STRIPE_PROVIDER_ID, type MedusaCommerceOptions, type MedusaStoreSdk } from './src/medusa.ts';
export { pollOrderStatus, SETTLED_STATES, type PollOptions, type PollResult } from './src/poll.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeCommerce } from './__treeshake-probe.ts';
