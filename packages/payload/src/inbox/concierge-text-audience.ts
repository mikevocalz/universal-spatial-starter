/** undefined keeps text off; null is explicit access for all customers. */
export function conciergeTextAudience(env: Readonly<Record<string, string | undefined>>): ReadonlySet<number> | null | undefined {
  const mode = env.ATELIER_CONCIERGE_TEXT_AUDIENCE ?? 'demo';
  const list = env.ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS?.trim();
  if (mode === 'customers' && env.ATELIER_DEMO_STORE !== 'true' && !list) return null;
  if (mode !== 'demo' || !list || list.length > 256) return undefined;
  const ids = list.split(',').map((value) => value.trim());
  if (ids.length > 20 || ids.some((id) => !/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)) {
    return undefined;
  }
  return new Set(ids.map(Number));
}
