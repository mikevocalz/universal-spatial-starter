import { createHash } from 'node:crypto';

/** SHA-256 of the delivered body, hex. Rows keep this instead of the body. */
export function payloadHash(body: string | Uint8Array): string {
  return createHash('sha256').update(body).digest('hex');
}
