import { timingSafeEqual } from 'node:crypto';

/**
 * The tags Medusa's subscriber (apps/medusa/src/subscribers/storefront-revalidate.ts)
 * and Payload's products hook (packages/payload/src/storefront/revalidate.ts)
 * may name: one product page by handle, or every product listing.
 */
const TAG = /^(product:[a-z0-9]+(?:-[a-z0-9]+)*|products)$/;
const MAX_TAGS = 20;

/** Constant-time comparison against REVALIDATE_SECRET; false when the secret is unset. */
export function secretMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The body's tags, or null when the body is not `{ tags: string[] }` with known tags only. */
export function parseTags(body: unknown): string[] | null {
  const tags = (body as { tags?: unknown } | null)?.tags;
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS) return null;
  if (!tags.every((t): t is string => typeof t === 'string' && TAG.test(t))) return null;
  return [...new Set(tags)];
}
