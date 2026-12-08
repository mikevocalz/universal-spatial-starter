const adminOrigins = new Set(['https://admin.atelier.com', 'https://atelier-admin-psi.vercel.app']);

/** No fallback on another host and no forwarding of tokens or query strings. */
export function atelierAdminHref(raw: string | undefined): string | null {
  try {
    if (!raw?.trim()) return null;
    const url = new URL(raw);
    if (!adminOrigins.has(url.origin) || url.username || url.password ||
        url.search || url.hash || !['/', '/admin', '/admin/'].includes(url.pathname)) return null;
    return url.origin + '/admin';
  } catch {
    return null;
  }
}
