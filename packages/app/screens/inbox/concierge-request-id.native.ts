import { randomUUID } from 'expo-crypto';

/** Native path uses the platform's cryptographically secure random generator. */
export function conciergeRequestId(): string {
  return randomUUID();
}
