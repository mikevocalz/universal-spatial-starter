import { createHash } from "node:crypto"

type Scope = { environment: "sandbox"; bindingId: string; merchantId: string; locationId: string }
type Status = "PENDING" | "ACCEPTED" | "CANCELLED_BY_CUSTOMER" | "CANCELLED_BY_SELLER" | "DECLINED" | "NO_SHOW"
type Hint = { scope: Scope; bookingId: string; version: number; status: Status }
type Snapshot = Hint & {
  /** From a fresh, merchant-scoped Square read. Never accepted from a browser or the webhook body. */
  providerCustomerId: string
  startAt?: string
  segments?: readonly { durationMinutes: number }[]
}
type Consent = {
  /** Server-resolved proof for this same merchant/binding/location and customer pair. */
  scope: Scope
  providerCustomerId: string
  medusaCustomerId: string
  /** Opaque, immutable proof reference. Re-enrollment issues a new reference. */
  proofRef: string
  expiresAtMs: number
}
type Checkpoint = {
  uid: string
  version: number
  fingerprint: string
  customerKey: string
  businessProjected: boolean
  /** Kept after consent ends to prevent silent reassignment on a later grant. */
  ownerKey: string | null
  personalGrantKey: string | null
  lastGrantKey: string | null
}

type Target = "business_consultations" | "own_consultations"
type Projection = {
  target: Target
  operation: "upsert" | "remove"
  uid: string
  idempotencyKey: string
  /** Internal routing only; never serialize this plan into a public or manager API. */
  ownerCustomerId?: string
  startAt?: string
  endAt?: string
  status?: "PENDING" | "ACCEPTED"
}
type Reason = "disabled" | "scope_mismatch" | "invalid_snapshot" | "stale_readback" | "stale_version" | "version_conflict" | "customer_conflict" | "checkpoint_conflict" | "consent_replayed"

const id = /^[A-Za-z0-9_-]{1,192}$/
const validId = (value: unknown): value is string => typeof value === "string" && id.test(value)
const version = (n: number) => Number.isInteger(n) && n >= 0 && n <= 2_147_483_647
const digest = (...fields: (string | number | null)[]) => createHash("sha256").update(JSON.stringify(fields)).digest("hex")
const sameScope = (a: Scope, b: Scope) =>
  a.environment === "sandbox" && b.environment === "sandbox" &&
  a.bindingId === b.bindingId && a.merchantId === b.merchantId && a.locationId === b.locationId
const canonicalTime = (value: string): number => {
  const match = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value)
  if (!match || !match[1]) return NaN
  const day = Date.parse(match[1] + "T00:00:00Z")
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== match[1]) return NaN
  return Date.parse(value)
}
const statuses: readonly Status[] = ["PENDING", "ACCEPTED", "CANCELLED_BY_CUSTOMER", "CANCELLED_BY_SELLER", "DECLINED", "NO_SHOW"]

/**
 * Pure planning only; no network, DB, booking or calendar writes occur here.
 * The caller must resolve staff/location, read the minimized signed inbox row,
 * fresh Square snapshot, current consent and canonical checkpoint server-side.
 * A checkpoint is proposed, not persisted: an eventual coordinator must advance
 * it atomically with the canonical appointment and outbox entries.
 */
export function previewSquareBookingCalendar(input: {
  enabled: boolean
  nowMs: number
  scope: Scope
  hint: Hint
  snapshot: Snapshot
  consent?: Consent | null
  previous?: Checkpoint | null
}): { ready: false; reason: Reason } | { ready: true; checkpoint: Checkpoint; proposals: Projection[] } {
  if (!input.enabled) return { ready: false, reason: "disabled" }
  const { scope, hint, snapshot, previous, consent } = input
  if (!sameScope(scope, hint.scope) || !sameScope(scope, snapshot.scope) || hint.bookingId !== snapshot.bookingId ||
      ![scope.bindingId, scope.merchantId, scope.locationId, hint.bookingId].every(validId)) {
    return { ready: false, reason: "scope_mismatch" }
  }
  if (!version(hint.version) || !version(snapshot.version) || !statuses.includes(hint.status) ||
      !statuses.includes(snapshot.status) || !validId(snapshot.providerCustomerId) || !Number.isFinite(input.nowMs)) {
    return { ready: false, reason: "invalid_snapshot" }
  }
  if (snapshot.version < hint.version) return { ready: false, reason: "stale_readback" }
  if (snapshot.version === hint.version && hint.status !== snapshot.status) return { ready: false, reason: "version_conflict" }
  const uid = digest("square-booking-v1", scope.bindingId, scope.merchantId, scope.locationId, hint.bookingId)
  if (previous && (previous.uid !== uid || !version(previous.version))) return { ready: false, reason: "checkpoint_conflict" }
  if (previous && previous.version > snapshot.version) return { ready: false, reason: "stale_version" }

  const active = snapshot.status === "PENDING" || snapshot.status === "ACCEPTED" ? snapshot.status : null
  let timing: { startAt: string; endAt: string } | null = null
  if (active) {
    const rawStart = snapshot.startAt
    const segment = snapshot.segments?.[0]
    const start = rawStart ? canonicalTime(rawStart) : NaN
    // The pilot plans only one timed segment, not an assumed duration for overlapping assignments.
    if (!Number.isFinite(start) || snapshot.segments?.length !== 1 || !segment ||
        !Number.isInteger(segment.durationMinutes) || segment.durationMinutes < 1 || segment.durationMinutes > 1_440) {
      return { ready: false, reason: "invalid_snapshot" }
    }
    timing = { startAt: new Date(start).toISOString(), endAt: new Date(start + segment.durationMinutes * 60_000).toISOString() }
  }

  const customerKey = digest("square-booking-customer-v1", uid, snapshot.providerCustomerId)
  const fingerprint = digest("snapshot-v1", uid, snapshot.version, snapshot.status, timing?.startAt ?? null, timing?.endAt ?? null, customerKey)
  if (previous && previous.customerKey !== customerKey) return { ready: false, reason: "customer_conflict" }
  if (previous && previous.version === snapshot.version && previous.fingerprint !== fingerprint) {
    return { ready: false, reason: "version_conflict" }
  }

  const owner = active && consent && sameScope(scope, consent.scope) && consent.providerCustomerId === snapshot.providerCustomerId &&
    validId(consent.medusaCustomerId) && validId(consent.proofRef) && Number.isFinite(consent.expiresAtMs) && consent.expiresAtMs > input.nowMs ? consent.medusaCustomerId : null
  const ownerKey = owner ? digest("square-booking-owner-v1", uid, owner) : null
  const grant = ownerKey && consent ? digest("square-booking-grant-v1", ownerKey, consent.proofRef) : null
  if (previous && !previous.personalGrantKey && grant && grant === previous.lastGrantKey) {
    return { ready: false, reason: "consent_replayed" }
  }
  if (previous?.ownerKey && ownerKey && previous.ownerKey !== ownerKey) {
    return { ready: false, reason: "customer_conflict" }
  }

  const proposals: Projection[] = []
  function propose(target: Target, operation: Projection["operation"], audienceKey: string | null, ownerCustomerId?: string) {
    proposals.push({
      target, operation, uid, idempotencyKey: digest("square-booking-projection-v1", fingerprint, target, operation, audienceKey),
      ...(ownerCustomerId ? { ownerCustomerId } : {}),
      ...(operation === "upsert" && active && timing ? { status: active, ...timing } : {}),
    })
  }

  if (active && (!previous?.businessProjected || previous.fingerprint !== fingerprint)) propose("business_consultations", "upsert", null)
  if (!active && previous?.businessProjected) propose("business_consultations", "remove", null)
  if (active && owner && (grant !== previous?.personalGrantKey || previous?.fingerprint !== fingerprint)) {
    propose("own_consultations", "upsert", grant, owner)
  }
  if (!grant && previous?.personalGrantKey) propose("own_consultations", "remove", previous.personalGrantKey)

  return { ready: true, checkpoint: {
    uid, version: snapshot.version, fingerprint, customerKey, businessProjected: active !== null, ownerKey: ownerKey ?? previous?.ownerKey ?? null, personalGrantKey: grant, lastGrantKey: grant ?? previous?.lastGrantKey ?? null,
  }, proposals }
}
