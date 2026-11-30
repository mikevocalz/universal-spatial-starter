import { CommerceError } from './errors.ts';
import type { Money } from './types.ts';

// Stripe's lists of currencies whose minor unit is not 1/100
// (https://docs.stripe.com/currencies#zero-decimal and #three-decimal), the
// same lists Medusa's Stripe provider converts with (getSmallestUnit), so an
// amount converted here matches the PaymentIntent the backend created.
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
const THREE_DECIMAL = new Set(['BHD', 'JOD', 'KWD', 'OMR', 'TND']);

/** Digits after the decimal point in `currency`'s minor unit. */
export function minorUnitDigits(currency: string): number {
  const code = currency.toUpperCase();
  if (ZERO_DECIMAL.has(code)) return 0;
  if (THREE_DECIMAL.has(code)) return 3;
  return 2;
}

/** `{ amount, currency }` after checking the amount is a safe integer. */
export function money(amount: number, currency: string): Money {
  if (!Number.isSafeInteger(amount)) throw new CommerceError('backend', `Money amount must be an integer in minor units, got ${amount}.`);
  if (!/^[A-Za-z]{3}$/.test(currency)) throw new CommerceError('backend', `Not an ISO 4217 currency code: ${currency}.`);
  return { amount, currency: currency.toUpperCase() };
}

/**
 * Converts a major-unit amount (Medusa v2 stores and answers prices in the
 * currency's main unit, e.g. `34.95`) to minor units without float drift:
 * the number is printed with the currency's digits and the point removed.
 */
export function fromMajorUnits(major: number | string, currency: string): Money {
  const value = typeof major === 'string' ? Number(major) : major;
  if (!Number.isFinite(value)) throw new CommerceError('backend', `Not a finite amount: ${String(major)}.`);
  const digits = minorUnitDigits(currency);
  const fixed = Math.abs(value).toFixed(digits).replace('.', '');
  const amount = Number.parseInt(fixed, 10) * (value < 0 ? -1 : 1);
  return money(amount === 0 ? 0 : amount, currency);
}

/** Zero in `currency`. */
export function zero(currency: string): Money {
  return money(0, currency);
}
