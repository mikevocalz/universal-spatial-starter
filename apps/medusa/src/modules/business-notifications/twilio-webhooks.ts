// Twilio webhooks: request signature check, opt-out keywords, and the status
// order a delivery may move through.
//
// Signature: https://www.twilio.com/docs/usage/webhooks/webhooks-security
// (HMAC-SHA1 of the full URL followed by every POST parameter, sorted by
// name, as name+value, keyed with the account's auth token, base64).
// Keywords: https://help.twilio.com/articles/223134027 (default opt-out and
// opt-in keywords; Twilio matches the whole message, ignoring case).
import { createHmac, timingSafeEqual } from "node:crypto"

export function twilioSignature(authToken: string, url: string, params: Record<string, string | string[]>): string {
  let data = url
  for (const key of Object.keys(params).sort()) {
    const value = params[key]
    for (const item of Array.isArray(value) ? [...value].sort() : [value]) data += key + (item ?? "")
  }
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64")
}

export function validTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string | string[]>,
  signature: string | undefined,
): boolean {
  if (typeof signature !== "string" || signature.length === 0 || signature.length > 128) return false
  const expected = Buffer.from(twilioSignature(authToken, url, params))
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

const OPT_OUT = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "OPTOUT", "REVOKE"])
const OPT_IN = new Set(["START", "YES", "UNSTOP"])

/** What an inbound SMS body means for consent, or undefined for anything else. */
export function inboundKeyword(body: unknown): "stop" | "start" | undefined {
  if (typeof body !== "string") return undefined
  const word = body.trim().toUpperCase().replace(/[.!]+$/, "")
  if (OPT_OUT.has(word)) return "stop"
  if (OPT_IN.has(word)) return "start"
  return undefined
}

export const E164 = /^\+[1-9]\d{6,14}$/

export function isE164(value: unknown): value is string {
  return typeof value === "string" && E164.test(value)
}

/**
 * Twilio's MessageStatus values mapped onto a delivery, and how far along
 * each is, so a late or replayed "sent" never overwrites "delivered".
 * https://www.twilio.com/docs/messaging/api/message-resource#message-status-values
 */
export function twilioStatusOutcome(status: unknown): { status: "sent" | "delivered" | "failed"; rank: number } | undefined {
  switch (status) {
    case "accepted":
    case "scheduled":
    case "queued":
    case "sending":
    case "sent":
      return { status: "sent", rank: 1 }
    case "delivered":
    case "read":
      return { status: "delivered", rank: 2 }
    case "undelivered":
    case "failed":
      return { status: "failed", rank: 2 }
    default:
      return undefined
  }
}
