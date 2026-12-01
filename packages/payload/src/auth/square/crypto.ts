import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';

/** Independent encryption keyring; keys are server-only, never the OAuth secret.
 * AAD binds ciphertext to the app, tenant and merchant. Old keys are read-only
 * after rotation; all new writes use activeKeyId. */
export function createSquareTokenCipher(options: { activeKeyId: string; keys: Readonly<Record<string, Uint8Array>> }) {
  const keys = new Map<string, Buffer>();
  for (const [id, key] of Object.entries(options.keys)) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || key.byteLength !== 32) throw new Error('Invalid Square AES-256 key');
    keys.set(id, Buffer.from(key));
  }
  const active = keys.get(options.activeKeyId);
  if (!active) throw new Error('Missing active Square encryption key');
  const envelope = z.object({
    v: z.literal(1), kid: z.string(), iv: z.string(), tag: z.string(), ciphertext: z.string(),
  });
  return {
    seal(value: string, binding: readonly string[]): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', active, iv);
      cipher.setAAD(Buffer.from(JSON.stringify(binding)));
      const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
      return JSON.stringify({ v: 1, kid: options.activeKeyId, iv: iv.toString('base64url'),
        tag: cipher.getAuthTag().toString('base64url'), ciphertext: ciphertext.toString('base64url') });
    },
    open(value: string, binding: readonly string[]): string {
      try {
        const parsed = envelope.parse(JSON.parse(value));
        const key = keys.get(parsed.kid);
        const iv = Buffer.from(parsed.iv, 'base64url');
        const tag = Buffer.from(parsed.tag, 'base64url');
        if (!key || iv.length !== 12 || tag.length !== 16) throw new Error('Invalid envelope');
        const decipher = createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAAD(Buffer.from(JSON.stringify(binding)));
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(Buffer.from(parsed.ciphertext, 'base64url')), decipher.final()]).toString('utf8');
      } catch {
        throw new Error('Unable to decrypt Square credentials');
      }
    },
  };
}
export type SquareTokenCipher = ReturnType<typeof createSquareTokenCipher>;
