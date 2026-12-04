/** Browser/Node path: never import native Expo modules into the web bundle.
 * Production authentication and Web Crypto use a secure origin.
 */
export function conciergeRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID !== 'function') {
    throw new Error('Secure request ID generation is unavailable.');
  }
  return globalThis.crypto.randomUUID();
}
