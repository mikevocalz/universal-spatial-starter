import { timingSafeEqual } from 'node:crypto';

/**
 * The tags Medusa's subscriber (apps/medusa/src/subscribers/storefront-revalidate.ts)
 * and Payload's products hook (packages/payload/src/storefront/revalidate.ts)
 * may name: one product page by handle, or every product listing. Medusa
 * handles may hold dots, underscores and capitals; Next caps a tag at 256
 * characters.
 */
const TAG = /^(product:[A-Za-z0-9._-]{1,200}|products|page:home|journal:index)$/;
const MAX_TAGS = 20;

/** Constant-time comparison against REVALIDATE_SECRET; false when the secret is unset. */
export function secretMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The body's known tags. One unknown tag does not cost the others: it is
 * dropped, so `products` still goes stale. Null when nothing usable is left.
 */
export function parseTags(body: unknown): string[] | null {
  const tags = (body as { tags?: unknown } | null)?.tags;
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS) return null;
  const known = [...new Set(tags.filter((t): t is string => typeof t === 'string' && TAG.test(t)))];
  return known.length > 0 ? known : null;
}

/** Product handles a page may be built for: the tag's handle rule, so a random path never reaches the cache. */
export const isProductHandle = (handle: string): boolean => /^[A-Za-z0-9._-]{1,200}$/.test(handle);
