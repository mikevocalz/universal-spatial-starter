// Wishlist rules (ATELIER Prompt 3, M5). A wishlist holds Medusa product ids;
// the bag moved to Medusa carts (docs/evidence/M2/DECISIONS.md, decision 3).
// Pure functions: the endpoints in ./endpoints.ts do the I/O.

/** Most products one wishlist holds. */
export const MAX_WISHLIST_ITEMS = 200;

/** A Medusa product id: `prod_` and a ULID today, up to 64 characters allowed. */
export const PRODUCT_ID_PATTERN = /^prod_[0-9A-Za-z]{1,64}$/;

export function isProductId(value: unknown): value is string {
  return typeof value === 'string' && PRODUCT_ID_PATTERN.test(value);
}

/** A validated toggle request, or the problems that refused it. */
export type ToggleBody = { ok: true; productId: string; saved: boolean } | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates `{ productId, saved }`. */
export function parseToggleBody(body: unknown): ToggleBody {
  if (!isRecord(body)) return { ok: false, errors: ['body must be { productId, saved }'] };
  const errors: string[] = [];
  if (!isProductId(body.productId)) errors.push('productId must be a Medusa product id (prod_...)');
  if (typeof body.saved !== 'boolean') errors.push('saved must be true or false');
  return errors.length > 0 ? { ok: false, errors } : { ok: true, productId: body.productId as string, saved: body.saved as boolean };
}

/** What a toggle does to the stored list. */
export type ToggleResult = { kind: 'changed'; productIds: string[] } | { kind: 'unchanged'; productIds: string[] } | { kind: 'full'; productIds: string[] };

/**
 * Sets whether `productId` is in `existing`. Saving one already saved, or
 * removing one that is absent, leaves the list as it is, so a retried request
 * is harmless. A new product past {@link MAX_WISHLIST_ITEMS} is refused as
 * `full`. Order is kept, new products go last, and `existing` is not modified.
 */
export function toggleProductId(existing: readonly string[], productId: string, saved: boolean): ToggleResult {
  const present = existing.includes(productId);
  if (saved === present) return { kind: 'unchanged', productIds: [...existing] };
  if (!saved) return { kind: 'changed', productIds: existing.filter((id) => id !== productId) };
  if (existing.length >= MAX_WISHLIST_ITEMS) return { kind: 'full', productIds: [...existing] };
  return { kind: 'changed', productIds: [...existing, productId] };
}

/** Product ids as Payload returns the `items` rows, first occurrence kept. */
export function productIdsFromDoc(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  for (const row of items) {
    if (isRecord(row) && typeof row.productId === 'string' && !seen.has(row.productId)) seen.add(row.productId);
  }
  return [...seen];
}

/**
 * The `items` field's check: at most {@link MAX_WISHLIST_ITEMS} rows, each a
 * product id, none repeated. Returns `true` or the message Payload shows.
 */
export function itemsProblem(value: unknown): true | string {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value)) return 'Items must be a list.';
  if (value.length > MAX_WISHLIST_ITEMS) return `A wishlist holds at most ${MAX_WISHLIST_ITEMS} products.`;
  const seen = new Set<string>();
  for (const row of value) {
    const productId = isRecord(row) ? row.productId : undefined;
    if (!isProductId(productId)) return 'Each item needs a Medusa product id (prod_...).';
    if (seen.has(productId)) return `${productId} is in the wishlist twice.`;
    seen.add(productId);
  }
  return true;
}
