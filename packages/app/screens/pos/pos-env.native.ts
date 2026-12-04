import { readCommerceEnv, type CommerceConfig } from '@acme/commerce';

/**
 * The Medusa backend the register signs in to, from this build's public
 * variables (the same pair the storefront reads). Expo inlines only literal
 * `process.env.EXPO_PUBLIC_*` reads, so they are spelled out here.
 */
export function posBackend(): CommerceConfig {
  return readCommerceEnv({
    MEDUSA_BACKEND_URL: process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL,
    MEDUSA_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
  });
}
