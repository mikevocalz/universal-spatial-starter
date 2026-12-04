// Uber Direct webhook verification and parsing. Uber signs the payload with
// HMAC SHA-256 using the webhook signing key and sends the hex digest in
// x-uber-signature (x-postmates-signature for delivery status and courier
// updates): https://developer.uber.com/docs/deliveries/guides/webhooks.
// The signature is checked over the exact bytes received, before any parse.
import { createHmac, timingSafeEqual } from "node:crypto"

export function verifyUberSignature(rawBody: Buffer | string | undefined, header: string | string[] | undefined, signingKey: string): boolean {
  if (rawBody === undefined || !signingKey) return false
  const given = (Array.isArray(header) ? header[0] : header)?.trim().toLowerCase()
  if (!given || !/^[0-9a-f]{64}$/.test(given)) return false
  const wanted = createHmac("sha256", signingKey).update(rawBody).digest()
  const provided = Buffer.from(given, "hex")
  return provided.length === wanted.length && timingSafeEqual(provided, wanted)
}

export type UberStatusEvent = {
  eventId: string
  deliveryId: string
  status: string
  /** When Uber says the change happened (UTC instant). */
  occurredAt: Date
  liveMode: boolean
  courierImminent: boolean
}

export type ParsedUberEvent = { kind: "status"; event: UberStatusEvent } | { kind: "ignored"; reason: string }

/** Reads an event.delivery_status payload (fields as in Uber's status webhook reference). */
export function parseUberEvent(body: unknown): ParsedUberEvent {
  if (typeof body !== "object" || body === null) return { kind: "ignored", reason: "not an object" }
  const b = body as Record<string, unknown>
  if (b.kind !== "event.delivery_status") return { kind: "ignored", reason: `kind ${String(b.kind).slice(0, 40)}` }
  const { id, delivery_id, status, created, live_mode } = b
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return { kind: "ignored", reason: "event id" }
  if (typeof delivery_id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(delivery_id)) return { kind: "ignored", reason: "delivery id" }
  if (typeof status !== "string" || !/^[a-z_]{1,40}$/.test(status)) return { kind: "ignored", reason: "status" }
  const occurred = typeof created === "string" ? Date.parse(created) : NaN
  if (!Number.isFinite(occurred)) return { kind: "ignored", reason: "created" }
  const data = typeof b.data === "object" && b.data !== null ? (b.data as Record<string, unknown>) : {}
  return {
    kind: "status",
    event: {
      eventId: id,
      deliveryId: delivery_id,
      status,
      occurredAt: new Date(occurred),
      liveMode: live_mode !== false,
      courierImminent: data.courier_imminent === true,
    },
  }
}
