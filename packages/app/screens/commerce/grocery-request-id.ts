export function groceryRequestId(): string {
  return globalThis.crypto.randomUUID();
}
