import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { SquareConnectionStore } from './store.ts';

const revokeEvent = z.object({
  type: z.literal('oauth.authorization.revoked'),
  merchant_id: z.string().min(1),
  event_id: z.string().min(1),
  created_at: z.iso.datetime({ offset: true }),
  data: z.object({ object: z.object({ revocation: z.object({ revoked_at: z.iso.datetime({ offset: true }) }) }) }),
});

/** Validate the exact subscription URL and unmodified bytes, not parsed JSON. */
export function verifySquareWebhook(signature: string | null, raw: Uint8Array, notificationURL: string, signatureKey: string): boolean {
  if (!signature || !signatureKey || !/^[A-Za-z0-9+/]{43}=$/.test(signature)) return false;
  const expected = createHmac('sha256', signatureKey).update(notificationURL, 'utf8').update(raw).digest();
  const provided = Buffer.from(signature, 'base64');
  return provided.length === expected.length && timingSafeEqual(expected, provided);
}

/** Mount on a dedicated server route outside Better Auth's parsed-body endpoints.
 * Configure the exact subscription URL/key for this application's environment. */
export function createSquareWebhookHandler(options: {
  store: SquareConnectionStore; notificationURL: string; signatureKey: string;
}) {
  if (!options.signatureKey || new URL(options.notificationURL).protocol !== 'https:') {
    throw new Error('Square webhook requires its HTTPS subscription URL and signature key');
  }
  const maxBytes = 1024 * 1024;
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    if (!request.body || Number(request.headers.get('content-length') ?? 0) > maxBytes) return new Response(null, { status: 413 });
    let raw: Buffer;
    try {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        chunks.push(value);
      }
      raw = Buffer.concat(chunks);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!verifySquareWebhook(request.headers.get('x-square-hmacsha256-signature'), raw, options.notificationURL, options.signatureKey)) {
      return new Response(null, { status: 401 });
    }
    // Monitoring only: a failed write must not change the delivery outcome.
    try { await options.store.recordWebhookDelivery?.(new Date()); } catch { /* health timestamp is best-effort */ }
    let payload: unknown;
    try { payload = JSON.parse(raw.toString('utf8')); }
    catch { return new Response(null, { status: 400 }); }
    const type = z.object({ type: z.string() }).safeParse(payload);
    if (!type.success) return new Response(null, { status: 400 });
    if (type.data.type !== 'oauth.authorization.revoked') return new Response(null, { status: 204 });
    const event = revokeEvent.safeParse(payload);
    if (!event.success) return new Response(null, { status: 400 });
    try {
      await options.store.recordRevocation({ eventId: event.data.event_id, merchantId: event.data.merchant_id, createdAt: new Date(event.data.data.object.revocation.revoked_at) });
    } catch {
      // Return a retryable response; never acknowledge an uncommitted revocation.
      return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  };
}
