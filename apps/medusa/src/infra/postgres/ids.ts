import { createHash } from "node:crypto"

// pg-boss job ids are uuids. Medusa names its jobs with strings (BullMQ job
// ids such as "retry:<workflow>:<transaction>:<step>:<attempt>"), so each name
// maps to a name-based uuid (RFC 9562 section 5.5, version 5): the same name
// gives the same id in every process, which is what makes a second
// `send` of the same job a no-op, as a repeated BullMQ jobId is.
const NAMESPACE = Buffer.from("6f0a4d2e9b1c4c8a8f3e2d1c0b9a8f7e", "hex")

export function jobUuid(name: string): string {
  const hash = createHash("sha1").update(NAMESPACE).update(name, "utf8").digest()
  const bytes = Buffer.from(hash.subarray(0, 16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x50
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = bytes.toString("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
