import type { Env } from '../env.ts';
import { readMedusaAdminEnv } from '../inbox/medusa-admin.ts';
import type { ProviderHealth, ProviderStatus } from './providers.ts';

const providers = [
  { key: 'storefront', provider: 'catalog-search', label: 'Storefront search' },
  { key: 'pos', provider: 'pos-search', label: 'POS product search' },
] as const;

function row(provider: (typeof providers)[number], status: ProviderStatus, detail: string): ProviderHealth {
  return { provider: provider.provider, label: provider.label, status, detail, dashboardUrl: null, linkNeeds: [] };
}

/** Report this request's query check, not historical or indexing evidence. */
export async function catalogSearchHealth(env: Env, request: typeof fetch = fetch): Promise<ProviderHealth[]> {
  const unknown = (detail: string) => providers.map((provider) => row(provider, 'unknown', detail));
  let auth: ReturnType<typeof readMedusaAdminEnv>;
  try {
    auth = readMedusaAdminEnv(env);
  } catch {
    return unknown('Set a valid MEDUSA_BACKEND_URL on the Payload host.');
  }
  if (!auth) return unknown('Set MEDUSA_BACKEND_URL and MEDUSA_ADMIN_API_KEY on the Payload host.');
  let data: unknown;
  try {
    const response = await request(`${auth.backendUrl}/admin/catalog-search/health`, {
      headers: { authorization: `Basic ${auth.apiKey}`, accept: 'application/json' },
      signal: AbortSignal.timeout(3_500),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) return unknown('Medusa did not authorize or return a search check.');
    data = await response.json();
  } catch {
    return unknown('Medusa did not return a search check in time.');
  }
  if (!data || typeof data !== 'object' || !('mode' in data)) return unknown('Medusa did not report the search mode.');
  const dto = data as { mode?: unknown; storefront?: unknown; pos?: unknown };
  return providers.map((provider) => {
    if (dto.mode === 'invalid') return row(provider, 'invalid', 'Set CATALOG_SEARCH_MODE to off, postgres or meilisearch on Medusa.');
    const state = dto[provider.key];
    if (provider.key === 'storefront' && dto.mode === 'off' && state === 'disabled') {
      return row(provider, 'unconfigured', 'Indexed search is off. The storefront uses Store Products.');
    }
    if (provider.key === 'pos' && state === 'disabled' && ['off', 'postgres', 'meilisearch'].some((mode) => mode === dto.mode)) {
      return row(provider, 'unconfigured', 'Free-text POS search needs a separate staff Meilisearch deployment. Exact barcode and SKU lookups still use Medusa.');
    }
    const engine = dto.mode === 'meilisearch' ? 'Meilisearch' : dto.mode === 'postgres' && provider.key === 'storefront' ? 'PostgreSQL basic search' : undefined;
    if (engine && state === 'responding') return row(provider, 'responding', `${engine} answered a test query. This does not check how current the index is.`);
    if (engine && state === 'unavailable') return row(provider, 'unavailable', `${engine} did not answer the test query. Check the index and query permissions on Medusa.`);
    if (engine && provider.key === 'pos' && state === 'invalid') return row(provider, 'invalid', 'Check the separate staff Meilisearch origin and credentials on Medusa.');
    return row(provider, 'unknown', 'Medusa did not report this search check.');
  });
}
