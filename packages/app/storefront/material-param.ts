/**
 * The chosen material rides in the web URL as `?material=<id>` (STORE-CONTRACT.md
 * §3), so a shared or reloaded link opens on the same cloth. Pages are static,
 * so the screens read the parameter after mount instead of through
 * useSearchParams (which would opt the route out of static rendering).
 */
export const MATERIAL_PARAM = 'material';

/** The material id in a query string, if it is one of `allowed`. */
export function readMaterialParam<T extends string>(search: string, allowed: readonly T[]): T | undefined {
  const value = new URLSearchParams(search).get(MATERIAL_PARAM);
  return allowed.find((id) => id === value);
}

/** `href` with the material set, or removed when `id` is null. Keeps other parameters and the hash. */
export function withMaterialParam(href: string, id: string | null): string {
  const hashAt = href.indexOf('#');
  const hash = hashAt < 0 ? '' : href.slice(hashAt);
  const beforeHash = hashAt < 0 ? href : href.slice(0, hashAt);
  const queryAt = beforeHash.indexOf('?');
  const path = queryAt < 0 ? beforeHash : beforeHash.slice(0, queryAt);
  const params = new URLSearchParams(queryAt < 0 ? '' : beforeHash.slice(queryAt + 1));
  if (id) params.set(MATERIAL_PARAM, id);
  else params.delete(MATERIAL_PARAM);
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}${hash}`;
}

/** The current page's material parameter (web only; undefined on native and on the server). */
export function currentMaterialParam<T extends string>(allowed: readonly T[]): T | undefined {
  const search = globalThis.location?.search;
  return search ? readMaterialParam(search, allowed) : undefined;
}

/**
 * Writes the choice into the address bar without a navigation or a history
 * entry: choosing a cloth is not a page change, so Back still leaves the page.
 */
export function replaceMaterialParam(id: string | null): void {
  const { location, history } = globalThis;
  if (!location || !history?.replaceState) return;
  const next = withMaterialParam(`${location.pathname}${location.search}${location.hash}`, id);
  // Next.js patches replaceState and keeps its own router state; it documents passing null.
  history.replaceState(null, '', next);
}
