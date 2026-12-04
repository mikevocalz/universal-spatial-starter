import { readCommerceEnv, type CommerceConfig } from '@acme/commerce';

/**
 * The Medusa backend the register signs in to, on the web build. The register
 * route ships in apps/mobile only; this file keeps the shared screen
 * resolvable under Next with the web app's literal public variables.
 */
export function posBackend(): CommerceConfig {
  return readCommerceEnv({
    MEDUSA_BACKEND_URL: process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL,
    MEDUSA_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
  });
}
