// Guest bag merge rules (docs/evidence/W4/CONTRACT.md, "Guest bag merge").
// Pure functions: the endpoint in ./endpoints.ts does the I/O.

/** Most units of one line. */
export const MAX_LINE_QUANTITY = 99;
/** Most lines one bag holds. */
export const MAX_BAG_LINES = 100;
/** Longest product or variant id. */
export const MAX_ID_LENGTH = 128;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;

/** One bag line. `variantId` is absent for a product with no variants. */
export interface BagLine {
  productId: string;
  variantId?: string;
  quantity: number;
}

/** A validated merge request, or the problems that refused it. */
export type MergeBody = { ok: true; items: BagLine[] } | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function idProblem(value: unknown, field: string, at: string): string | undefined {
  if (typeof value !== 'string') return `${at}.${field} must be a string`;
  if (value.length === 0 || value.length > MAX_ID_LENGTH) return `${at}.${field} must be 1 to ${MAX_ID_LENGTH} characters`;
  if (!ID_PATTERN.test(value)) return `${at}.${field} may hold letters, digits, '.', '_', ':' and '-' only`;
  return undefined;
}

/**
 * Validates `{ items: [{ productId, variantId?, quantity }] }`. Any problem
 * refuses the whole body, so a half-valid guest bag never half-merges.
 */
export function parseMergeBody(body: unknown): MergeBody {
  if (!isRecord(body) || !Array.isArray(body.items)) return { ok: false, errors: ['body must be { items: [...] }'] };
  if (body.items.length > MAX_BAG_LINES) return { ok: false, errors: [`items may hold at most ${MAX_BAG_LINES} lines`] };
  const errors: string[] = [];
  const items: BagLine[] = [];
  body.items.forEach((raw, index) => {
    const at = `items[${index}]`;
    if (!isRecord(raw)) {
      errors.push(`${at} must be an object`);
      return;
    }
    const productProblem = idProblem(raw.productId, 'productId', at);
    if (productProblem !== undefined) errors.push(productProblem);
    const variantProblem = raw.variantId === undefined || raw.variantId === null ? undefined : idProblem(raw.variantId, 'variantId', at);
    if (variantProblem !== undefined) errors.push(variantProblem);
    const { quantity } = raw;
    const quantityOk = typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_LINE_QUANTITY;
    if (!quantityOk) errors.push(`${at}.quantity must be a whole number from 1 to ${MAX_LINE_QUANTITY}`);
    if (productProblem === undefined && variantProblem === undefined && quantityOk) {
      items.push({
        productId: raw.productId as string,
        ...(typeof raw.variantId === 'string' ? { variantId: raw.variantId } : {}),
        quantity: quantity as number,
      });
    }
  });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, items };
}

const lineKey = (line: Pick<BagLine, 'productId' | 'variantId'>) => `${line.productId}\u0000${line.variantId ?? ''}`;

/**
 * Adds `incoming` to `existing`. Lines with the same product and variant add
 * their quantities, capped at {@link MAX_LINE_QUANTITY}. New lines past
 * {@link MAX_BAG_LINES} are left out and counted in `dropped`. `applied`
 * counts the incoming lines that changed the bag. Neither input is modified.
 */
export function mergeLines(existing: readonly BagLine[], incoming: readonly BagLine[]): { items: BagLine[]; applied: number; dropped: number } {
  const items = existing.map((line) => ({ ...line }));
  const index = new Map(items.map((line, at) => [lineKey(line), at]));
  let applied = 0;
  let dropped = 0;
  for (const line of incoming) {
    const key = lineKey(line);
    const at = index.get(key);
    if (at !== undefined) {
      const current = items[at]!;
      const quantity = Math.min(MAX_LINE_QUANTITY, current.quantity + line.quantity);
      if (quantity !== current.quantity) applied += 1;
      current.quantity = quantity;
      continue;
    }
    if (items.length >= MAX_BAG_LINES) {
      dropped += 1;
      continue;
    }
    index.set(key, items.length);
    items.push({
      productId: line.productId,
      ...(line.variantId === undefined ? {} : { variantId: line.variantId }),
      quantity: Math.min(MAX_LINE_QUANTITY, line.quantity),
    });
    applied += 1;
  }
  return { items, applied, dropped };
}

/** Bag lines as Payload returns them (array rows carry an `id`, absent fields are null). */
export function linesFromDoc(items: unknown): BagLine[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((row): BagLine[] => {
    if (!isRecord(row) || typeof row.productId !== 'string' || typeof row.quantity !== 'number') return [];
    return [{ productId: row.productId, ...(typeof row.variantId === 'string' && row.variantId !== '' ? { variantId: row.variantId } : {}), quantity: row.quantity }];
  });
}
