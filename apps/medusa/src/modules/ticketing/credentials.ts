// Signed QR payloads for admission credentials, and the check at the door.
//
// A payload is `ATQ1.<key id>.<claims>.<signature>`: claims are base64url
// JSON naming the credential, its session and its business, and the
// signature is HMAC-SHA256 over everything before it, with a server key the
// client never sees. The signature stops forged and edited codes; the
// credential row decides whether a genuine code still admits, and the
// UPDATE ... WHERE status = 'active' admits it once.
import { createHmac, timingSafeEqual } from "node:crypto"

import { date, nullableDate, nullableText, text, type Sql } from "./sql"

const PREFIX = "ATQ1"
const DEV_KEY_ID = "dev"
// Development only: a fixed key so a local box office works without setup.
// readCredentialKeys refuses it whenever the environment is strict.
const DEV_KEY = Buffer.from("atelier-ticketing-development-key-not-for-production")

export type CredentialKeys = { activeKeyId: string; keys: ReadonlyMap<string, Buffer> }

export type CredentialClaims = { credentialId: string; sessionId: string; businessId: string }

/**
 * Reads TICKETING_CREDENTIAL_KEYS ("id:base64,id:base64") and
 * TICKETING_CREDENTIAL_ACTIVE_KEY_ID. Several keys let old tickets keep
 * scanning while new ones are signed with a fresh key. Each key must be at
 * least 32 bytes (`openssl rand -base64 32`).
 */
export function readCredentialKeys(env: NodeJS.ProcessEnv, strict: boolean): CredentialKeys {
  const raw = env.TICKETING_CREDENTIAL_KEYS?.trim()
  if (!raw) {
    if (strict) throw new Error("TICKETING_CREDENTIAL_KEYS is required: ticket QR codes cannot be signed without it.")
    return { activeKeyId: DEV_KEY_ID, keys: new Map([[DEV_KEY_ID, DEV_KEY]]) }
  }
  const keys = new Map<string, Buffer>()
  for (const entry of raw.split(",")) {
    const [id, value] = entry.trim().split(":")
    if (!id || !value || !/^[A-Za-z0-9_-]{1,16}$/.test(id)) throw new Error("TICKETING_CREDENTIAL_KEYS entries must be id:base64.")
    if (id === DEV_KEY_ID) throw new Error(`The key id "${DEV_KEY_ID}" is reserved for development.`)
    const key = Buffer.from(value, "base64")
    if (key.length < 32) throw new Error(`Ticket key ${id} must be at least 32 bytes.`)
    keys.set(id, key)
  }
  const activeKeyId = env.TICKETING_CREDENTIAL_ACTIVE_KEY_ID?.trim() || [...keys.keys()][0]
  if (!activeKeyId || !keys.has(activeKeyId)) throw new Error("TICKETING_CREDENTIAL_ACTIVE_KEY_ID must name a key in TICKETING_CREDENTIAL_KEYS.")
  return { activeKeyId, keys }
}

function sign(key: Buffer, message: string): Buffer {
  return createHmac("sha256", key).update(message).digest()
}

export function signCredential(keys: CredentialKeys, claims: CredentialClaims): string {
  const key = keys.keys.get(keys.activeKeyId)
  if (!key) throw new Error("The active ticket key is missing.")
  const body = Buffer.from(JSON.stringify({ c: claims.credentialId, s: claims.sessionId, b: claims.businessId })).toString("base64url")
  const head = `${PREFIX}.${keys.activeKeyId}.${body}`
  return `${head}.${sign(key, head).toString("base64url")}`
}

/** The claims of a payload signed by one of our keys, or null for anything else. */
export function verifyCredentialPayload(keys: CredentialKeys, payload: string): CredentialClaims | null {
  if (typeof payload !== "string" || payload.length > 512) return null
  const parts = payload.split(".")
  if (parts.length !== 4 || parts[0] !== PREFIX) return null
  const [prefix, keyId, body, signature] = parts
  if (!prefix || !keyId || !body || !signature) return null
  const key = keys.keys.get(keyId)
  if (!key) return null
  const expected = sign(key, `${prefix}.${keyId}.${body}`)
  const given = Buffer.from(signature, "base64url")
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"))
  } catch {
    return null
  }
  if (typeof parsed !== "object" || parsed === null) return null
  const record: Record<string, unknown> = { ...parsed }
  const { c, s, b } = record
  if (typeof c !== "string" || typeof s !== "string" || typeof b !== "string") return null
  return { credentialId: c, sessionId: s, businessId: b }
}

export type AdmissionResult =
  | { outcome: "admitted"; credentialId: string; admits: number; sessionId: string }
  | { outcome: "rejected"; reason: "invalid" | "wrong_session" | "already_admitted" | "revoked" | "session_ended"; message: string; admittedAt?: Date }

const rejected = (reason: Extract<AdmissionResult, { outcome: "rejected" }>["reason"], message: string, admittedAt?: Date): AdmissionResult => ({
  outcome: "rejected",
  reason,
  message,
  ...(admittedAt ? { admittedAt } : {}),
})

const INVALID = "This code is not a valid ticket for this venue."

/**
 * Admits the holder of a scanned code once. A forged or edited code, a code
 * from another business, a code for another session, a used code and a
 * refunded code are each refused with a reason the door staff can act on.
 */
export async function admit(
  db: Sql,
  keys: CredentialKeys,
  input: { businessId: string; payload: string; sessionId?: string; staffUserId: string; now?: Date },
): Promise<AdmissionResult> {
  const claims = verifyCredentialPayload(keys, input.payload)
  // Another business's genuine ticket gets the same answer as a forged one.
  if (!claims || claims.businessId !== input.businessId) return rejected("invalid", INVALID)
  if (input.sessionId && input.sessionId !== claims.sessionId) {
    return rejected("wrong_session", "This ticket is for a different session. Check the date and time on the ticket.")
  }
  const now = input.now ?? new Date()
  const { rows } = await db.raw(
    `update ticketing_credential c set status = 'admitted', admitted_at = ?, admitted_by = ?, updated_at = now()
       from ticketing_session s
      where c.id = ? and c.business_id = ? and c.session_id = ? and c.status = 'active' and c.deleted_at is null
        and s.id = c.session_id and s.ends_at > ?
      returning c.id, c.admits, c.session_id`,
    [now, input.staffUserId, claims.credentialId, input.businessId, claims.sessionId, now],
  )
  const row = rows[0]
  if (row) return { outcome: "admitted", credentialId: text(row, "id"), admits: Number(row.admits), sessionId: text(row, "session_id") }

  const current = await db.raw(
    `select c.status, c.admitted_at, c.revoke_reason, s.ends_at from ticketing_credential c join ticketing_session s on s.id = c.session_id
      where c.id = ? and c.business_id = ? and c.session_id = ? and c.deleted_at is null`,
    [claims.credentialId, input.businessId, claims.sessionId],
  )
  const found = current.rows[0]
  if (!found) return rejected("invalid", INVALID)
  const status = text(found, "status")
  if (status === "admitted") {
    const at = nullableDate(found, "admitted_at")
    return rejected("already_admitted", "This ticket was already used to enter.", at ?? undefined)
  }
  if (status === "revoked") {
    const reason = nullableText(found, "revoke_reason") ?? ""
    return rejected(
      "revoked",
      reason.startsWith("upgraded:") ? "This ticket was replaced by an upgrade. Scan the new ticket." : "This ticket was refunded and no longer admits.",
    )
  }
  if (date(found, "ends_at").getTime() <= now.getTime()) return rejected("session_ended", "This ticket was for a session that has ended.")
  return rejected("invalid", INVALID)
}
