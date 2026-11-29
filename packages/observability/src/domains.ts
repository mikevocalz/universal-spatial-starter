// The parts of the product a captured failure belongs to. Every
// captureDomainError and withDomainSpan call names one, so Sentry issues can
// be filtered, alerted on and owned per domain (docs/observability/alerts.md).
// Add a domain here before adding a call site for it.
export const OBSERVABILITY_DOMAINS = [
  'auth',
  'products',
  'cart',
  'checkout.stripe',
  'purchase.revenuecat',
  'entitlements.sync',
  'payload',
  'neon',
  'spatial.room',
  'spatial.webgpu',
  'spatial.skia',
  'spatial.xr',
  'assets.3d',
  'webhooks',
] as const;

export type ObservabilityDomain = (typeof OBSERVABILITY_DOMAINS)[number];

export function isObservabilityDomain(value: unknown): value is ObservabilityDomain {
  return typeof value === 'string' && (OBSERVABILITY_DOMAINS as readonly string[]).includes(value);
}
