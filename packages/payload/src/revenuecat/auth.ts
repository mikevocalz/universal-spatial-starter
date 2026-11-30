// The RevenueCat webhook's only credential is the Authorization header value
// set in the RevenueCat dashboard, sent verbatim on every delivery. Compared
// in constant time over SHA-256 digests, so neither the length nor a prefix
// of the expected value leaks through timing.
import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

export function authHeaderMatches(received: string | null | undefined, expected: string): boolean {
  if (typeof received !== 'string' || received === '' || expected === '') return false;
  return timingSafeEqual(digest(received), digest(expected));
}
