import { CommerceError } from './errors.ts';
import type { Address, CartLineInput, CheckoutInput, RefundRequestInput } from './types.ts';

/** Most units on one line. Matches the Payload bag's cap (packages/payload/src/bags/merge.ts). */
export const MAX_LINE_QUANTITY = 99;
/** Most lines one cart holds. */
export const MAX_CART_LINES = 100;
const MAX_ID_LENGTH = 128;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;

/** Throws `invalid_input` unless `id` is a plausible backend id. */
export function assertId(id: unknown, field: string): asserts id is string {
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH || !ID_PATTERN.test(id)) {
    throw new CommerceError('invalid_input', `${field} must be 1 to ${MAX_ID_LENGTH} letters, digits, '.', '_', ':' or '-'.`);
  }
}

const SLOT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,100}@\d{4}-\d{2}-\d{2}$/;

/** Throws `invalid_input` unless `id` is shaped like a delivery slot id, `{windowId}@{YYYY-MM-DD}`. */
export function assertSlotId(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !SLOT_ID_PATTERN.test(id)) throw new CommerceError('invalid_input', 'slotId must be a window id, "@" and a YYYY-MM-DD date.');
}

/**
 * Validates lines and folds duplicates: the same variant twice becomes one
 * line with the quantities added, capped at {@link MAX_LINE_QUANTITY}. With
 * `allowZero`, quantity 0 means "remove". Any object key besides `variantId`
 * and `quantity` is refused, so a price smuggled into a line never travels.
 */
export function normalizeLines(lines: readonly CartLineInput[], { allowZero = false } = {}): CartLineInput[] {
  if (!Array.isArray(lines)) throw new CommerceError('invalid_input', 'lines must be an array.');
  if (lines.length > MAX_CART_LINES) throw new CommerceError('invalid_input', `A cart holds at most ${MAX_CART_LINES} lines.`);
  const folded = new Map<string, number>();
  lines.forEach((line, index) => {
    if (typeof line !== 'object' || line === null) throw new CommerceError('invalid_input', `lines[${index}] must be an object.`);
    const extra = Object.keys(line).filter((key) => key !== 'variantId' && key !== 'quantity');
    if (extra.length > 0) throw new CommerceError('invalid_input', `lines[${index}] may hold only variantId and quantity; got ${extra.join(', ')}.`);
    assertId(line.variantId, `lines[${index}].variantId`);
    const min = allowZero ? 0 : 1;
    if (!Number.isInteger(line.quantity) || line.quantity < min || line.quantity > MAX_LINE_QUANTITY) {
      throw new CommerceError('invalid_input', `lines[${index}].quantity must be a whole number from ${min} to ${MAX_LINE_QUANTITY}.`);
    }
    folded.set(line.variantId, Math.min(MAX_LINE_QUANTITY, (folded.get(line.variantId) ?? 0) + line.quantity));
  });
  return [...folded].map(([variantId, quantity]) => ({ variantId, quantity }));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assertText(value: unknown, field: string, max: number, required = true): void {
  if (value === undefined && !required) return;
  if (typeof value !== 'string' || (required && value.trim() === '') || value.length > max) {
    throw new CommerceError('invalid_input', `${field} must be ${required ? '1' : '0'} to ${max} characters.`);
  }
}

function assertAddress(address: Address, field: string): void {
  if (typeof address !== 'object' || address === null) throw new CommerceError('invalid_input', `${field} is required.`);
  assertText(address.firstName, `${field}.firstName`, 120);
  assertText(address.lastName, `${field}.lastName`, 120);
  assertText(address.address1, `${field}.address1`, 200);
  assertText(address.address2, `${field}.address2`, 200, false);
  assertText(address.city, `${field}.city`, 120);
  assertText(address.province, `${field}.province`, 120);
  assertText(address.postalCode, `${field}.postalCode`, 20);
  assertText(address.phone, `${field}.phone`, 40, false);
  if (typeof address.countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(address.countryCode)) {
    throw new CommerceError('invalid_input', `${field}.countryCode must be an ISO 3166-1 alpha-2 code.`);
  }
}

export function assertCheckoutInput(input: CheckoutInput): void {
  assertId(input.cartId, 'cartId');
  if (typeof input.email !== 'string' || input.email.length > 254 || !EMAIL.test(input.email)) {
    throw new CommerceError('invalid_input', 'email must be an email address.');
  }
  assertAddress(input.shippingAddress, 'shippingAddress');
  if (input.billingAddress !== undefined) assertAddress(input.billingAddress, 'billingAddress');
  assertId(input.shippingOptionId, 'shippingOptionId');
}

export function assertRefundInput(input: RefundRequestInput): void {
  assertId(input.orderId, 'orderId');
  assertId(input.returnShippingOptionId, 'returnShippingOptionId');
  if (input.reasonId !== undefined) assertId(input.reasonId, 'reasonId');
  assertText(input.note, 'note', 1000, false);
  if (!Array.isArray(input.lines) || input.lines.length === 0) throw new CommerceError('invalid_input', 'lines must name at least one order line.');
  input.lines.forEach((line, index) => {
    assertId(line.lineId, `lines[${index}].lineId`);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_LINE_QUANTITY) {
      throw new CommerceError('invalid_input', `lines[${index}].quantity must be a whole number from 1 to ${MAX_LINE_QUANTITY}.`);
    }
  });
}
