/** No fallback on another host and no forwarding of tokens or query strings. */
export function atelierAdminHref(raw: string | undefined): string | null {
  try {
    if (!raw?.trim()) return null;
    const url = new URL(raw);
    if (url.origin !== 'https://admin.atelier.com' || url.username || url.password ||
        url.search || url.hash || !['/', '/admin', '/admin/'].includes(url.pathname)) return null;
    return 'https://admin.atelier.com/admin';
  } catch {
    return null;
  }
}
