// Commerce configuration. Every name here is new in this package; none of
// them is a secret (Medusa publishable keys only scope a storefront to its
// sales channels), so the public-prefixed copies are fine for client bundles.
//
// Server (Next route handlers, scripts):  MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY, MEDUSA_REGION_ID
// Web client:                             NEXT_PUBLIC_MEDUSA_BACKEND_URL, NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY, NEXT_PUBLIC_MEDUSA_REGION_ID
// Native client:                          EXPO_PUBLIC_MEDUSA_BACKEND_URL, EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY, EXPO_PUBLIC_MEDUSA_REGION_ID
//
// Bundlers inline only literal `process.env.NEXT_PUBLIC_X` reads, so each app
// passes its own literal reads in (README "Configuration"); this module never
// reads `process.env` itself.

/** The raw values, under the neutral names. */
export interface CommerceEnvInput {
  readonly MEDUSA_BACKEND_URL?: string | undefined;
  readonly MEDUSA_PUBLISHABLE_KEY?: string | undefined;
  readonly MEDUSA_REGION_ID?: string | undefined;
}

export type CommerceConfig =
  | { readonly kind: 'medusa'; readonly backendUrl: string; readonly publishableKey: string; readonly regionId: string | undefined }
  | { readonly kind: 'unconfigured'; readonly reason: string }
  | { readonly kind: 'invalid'; readonly reason: string };

function clean(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value.trim();
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '10.0.2.2']);

/**
 * Reads the Medusa settings. Both URL and publishable key, or neither:
 * neither is `unconfigured` (the demo store answers), one without the other
 * or a malformed value is `invalid`, which the app shows as an error state
 * rather than silently falling back to demo data.
 */
export function readCommerceEnv(env: CommerceEnvInput): CommerceConfig {
  const backendUrl = clean(env.MEDUSA_BACKEND_URL);
  const publishableKey = clean(env.MEDUSA_PUBLISHABLE_KEY);
  if (backendUrl === undefined && publishableKey === undefined) {
    return { kind: 'unconfigured', reason: 'MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY are not set; the in-memory demo store answers.' };
  }
  if (backendUrl === undefined || publishableKey === undefined) {
    return { kind: 'invalid', reason: 'Set both MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY, or neither.' };
  }
  let url: URL;
  try {
    url = new URL(backendUrl);
  } catch {
    return { kind: 'invalid', reason: 'MEDUSA_BACKEND_URL is not a URL.' };
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
    return { kind: 'invalid', reason: 'MEDUSA_BACKEND_URL must use https (http only for a local backend).' };
  }
  if (url.username !== '' || url.password !== '') return { kind: 'invalid', reason: 'MEDUSA_BACKEND_URL must not carry credentials.' };
  if (!publishableKey.startsWith('pk_')) {
    return { kind: 'invalid', reason: 'MEDUSA_PUBLISHABLE_KEY must be a Medusa publishable key (pk_...). Secret API keys never belong in a storefront.' };
  }
  return { kind: 'medusa', backendUrl: url.origin + url.pathname.replace(/\/+$/, ''), publishableKey, regionId: clean(env.MEDUSA_REGION_ID) };
}
