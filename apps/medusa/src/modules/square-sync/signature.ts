import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Square webhook signature check: HMAC-SHA256 over the exact subscription URL
 * followed by the unmodified request bytes, compared in constant time
 * (https://developer.squareup.com/docs/webhooks/step3validate). Same rule as
 * Payload's OAuth revocation handler (packages/payload/src/auth/square/webhook.ts);
 * apps/medusa does not depend on @acme/payload, so the ten lines are repeated.
 */
export function verifySquareSignature(signature: string | null | undefined, raw: Uint8Array, notificationUrl: string, signatureKey: string): boolean {
  if (!signature || !signatureKey || !/^[A-Za-z0-9+/]{43}=$/.test(signature)) return false
  const expected = createHmac("sha256", signatureKey).update(notificationUrl, "utf8").update(raw).digest()
  const provided = Buffer.from(signature, "base64")
  return provided.length === expected.length && timingSafeEqual(expected, provided)
}

export function signSquarePayload(raw: Uint8Array | string, notificationUrl: string, signatureKey: string): string {
  return createHmac("sha256", signatureKey).update(notificationUrl, "utf8").update(raw).digest("base64")
}
