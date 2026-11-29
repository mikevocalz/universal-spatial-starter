import { BillingError, type BillingErrorCode } from './types.ts';

/**
 * Both SDKs number their errors the same way for the codes the app reads
 * (react-native-purchases: string "1"; purchases-js: enum 1). Sources:
 * @revenuecat/purchases-typescript-internal 21.0.0 generated/error-codes.d.ts
 * and @revenuecat/purchases-js 1.79.0 ErrorCode.
 */
const CANCELLED = 1;
const CODES: Record<number, BillingErrorCode> = {
  2: 'store_problem',
  3: 'not_allowed',
  6: 'already_owned',
  7: 'receipt_in_use',
  10: 'network',
  11: 'invalid_key',
  13: 'receipt_in_use',
  20: 'payment_pending',
  23: 'not_configured',
  24: 'not_supported',
  35: 'network',
  40: 'receipt_in_use',
};

function numericCode(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const raw = (error as { code?: unknown; errorCode?: unknown }).errorCode ?? (error as { code?: unknown }).code;
  const value = typeof raw === 'string' ? Number(raw) : raw;
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** True when the customer closed the store sheet or checkout. Not an error. */
export function isUserCancellation(error: unknown): boolean {
  if (error && typeof error === 'object' && (error as { userCancelled?: unknown }).userCancelled === true) return true;
  return numericCode(error) === CANCELLED;
}

/**
 * Wraps an SDK error in a BillingError with a code the UI maps to copy. The
 * SDK message is kept for engineering diagnostics only; it never reaches the
 * screen, and the cause is not serialised into it.
 */
export function toBillingError(error: unknown): BillingError {
  if (error instanceof BillingError) return error;
  const code = numericCode(error);
  const mapped: BillingErrorCode = code === null ? 'unknown' : (CODES[code] ?? 'unknown');
  const message = error instanceof Error ? error.message : 'RevenueCat call failed';
  return new BillingError(mapped, message, { cause: error });
}
