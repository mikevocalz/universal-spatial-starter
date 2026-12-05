import { previewSquareBookingCalendar } from "../modules/square-sync/booking-calendar-preview"

type Input = Parameters<typeof previewSquareBookingCalendar>[0]
const scope = { environment: "sandbox", bindingId: "binding", merchantId: "merchant", locationId: "location" } as const
const hint = { scope, bookingId: "book-1", version: 2, status: "ACCEPTED" } as const
const snapshot = { ...hint, providerCustomerId: "provider-customer", startAt: "2027-03-14T01:45:00-05:00", segments: [{ durationMinutes: 30 }] }
const nowMs = Date.parse("2027-03-13T10:00:00Z")
const consent = { scope, providerCustomerId: "provider-customer", medusaCustomerId: "local-owner", proofRef: "consent-1", expiresAtMs: nowMs + 1000 }
const base: Input = { enabled: true, nowMs, scope, hint, snapshot, consent }
function plan(changes: Partial<Input> = {}) {
  const result = previewSquareBookingCalendar({ ...base, ...changes })
  if (!result.ready) throw new Error(result.reason)
  return result
}

test("requires explicit preview opt-in", () => {
  expect(previewSquareBookingCalendar({ ...base, enabled: false })).toEqual({ ready: false, reason: "disabled" })
})

test("creates two deterministic proposed targets with one stable booking UID and no provider identity", () => {
  const first = plan()
  expect(plan()).toEqual(first)
  expect(first.proposals).toMatchObject([
    { operation: "upsert", target: "business_consultations", status: "ACCEPTED", startAt: "2027-03-14T06:45:00.000Z", endAt: "2027-03-14T07:15:00.000Z" },
    { operation: "upsert", target: "own_consultations", ownerCustomerId: "local-owner" },
  ])
  const [business, personal] = first.proposals
  expect(business?.uid).toBe(personal?.uid)
  expect(business?.idempotencyKey).not.toBe(personal?.idempotencyKey)
  expect(business).not.toHaveProperty("ownerCustomerId")
  expect(JSON.stringify(first)).not.toContain("provider-customer")
  expect(JSON.stringify(first)).not.toContain("consent-1")
  expect(plan({ previous: first.checkpoint }).proposals).toEqual([])
})

test("does not reuse ownership when proof is missing, expired, unrelated, or scoped to another merchant", () => {
  for (const offered of [null, { ...consent, expiresAtMs: nowMs }, { ...consent, providerCustomerId: "someone-else" },
    { ...consent, scope: { ...scope, merchantId: "other" } }, { ...consent, proofRef: "" }]) {
    expect(plan({ consent: offered }).proposals.map((p) => p.target)).toEqual(["business_consultations"])
  }
})

test("rejects wrong booking, location, or binding before comparing versions", () => {
  for (const wrong of [{ ...snapshot, bookingId: "book-2" }, { ...snapshot, scope: { ...scope, locationId: "other" } },
    { ...snapshot, scope: { ...scope, bindingId: "reconnected" } }]) {
    expect(previewSquareBookingCalendar({ ...base, snapshot: wrong })).toEqual({ ready: false, reason: "scope_mismatch" })
  }
})

test("refuses a lagging provider or incompatible equal-version webhook and readback", () => {
  expect(previewSquareBookingCalendar({ ...base, snapshot: { ...snapshot, version: 1 } })).toEqual({ ready: false, reason: "stale_readback" })
  expect(previewSquareBookingCalendar({ ...base, snapshot: { ...snapshot, status: "DECLINED" } })).toEqual({ ready: false, reason: "version_conflict" })
})

test("takes the newer provider revision, retains the UID, and rejects an out-of-order change", () => {
  const first = plan()
  const later = plan({ snapshot: { ...snapshot, version: 3, startAt: "2027-03-15T18:00:00Z" }, previous: first.checkpoint })
  expect(later.checkpoint.version).toBe(3)
  expect(later.checkpoint.uid).toBe(first.checkpoint.uid)
  expect(later.proposals.map(p => p.startAt)).toEqual(["2027-03-15T18:00:00.000Z", "2027-03-15T18:00:00.000Z"])
  expect(previewSquareBookingCalendar({ ...base, previous: later.checkpoint })).toEqual({ ready: false, reason: "stale_version" })
  expect(previewSquareBookingCalendar({ ...base, previous: first.checkpoint, snapshot: { ...snapshot, startAt: "2027-03-15T18:00:00Z" } }))
    .toEqual({ ready: false, reason: "version_conflict" })
})

test("cancellation gives both existing projections a removal with no owner or schedule leak; retries are empty", () => {
  const first = plan()
  const cancelled = { ...snapshot, version: 3, status: "CANCELLED_BY_SELLER" } as const
  const removed = plan({ snapshot: cancelled, previous: first.checkpoint })
  expect(removed.proposals.map(p => [p.target, p.operation])).toEqual([["business_consultations", "remove"], ["own_consultations", "remove"]])
  for (const proposal of removed.proposals) {
    expect(proposal).not.toHaveProperty("ownerCustomerId")
    expect(proposal).not.toHaveProperty("startAt")
  }
  expect(plan({ snapshot: cancelled, previous: removed.checkpoint }).proposals).toEqual([])
})

test("revocation removes only the personal target; reenrollment needs a new proof and idempotency key", () => {
  const first = plan()
  const revoked = plan({ consent: null, previous: first.checkpoint })
  expect(revoked.proposals.map(p => [p.target, p.operation])).toEqual([["own_consultations", "remove"]])
  expect(previewSquareBookingCalendar({ ...base, previous: revoked.checkpoint })).toEqual({ ready: false, reason: "consent_replayed" })
  const restored = plan({ consent: { ...consent, proofRef: "consent-2" }, previous: revoked.checkpoint })
  expect(restored.proposals.map(p => [p.target, p.operation])).toEqual([["own_consultations", "upsert"]])
  expect(restored.proposals[0]?.idempotencyKey).not.toBe(first.proposals[1]?.idempotencyKey)
})

test("refuses to move an existing consented appointment to a different owner after revocation or to another Square customer", () => {
  const first = plan()
  const revoked = plan({ consent: null, previous: first.checkpoint })
  expect(previewSquareBookingCalendar({ ...base, previous: revoked.checkpoint, consent: { ...consent, medusaCustomerId: "wrong-owner", proofRef: "consent-2" } }))
    .toEqual({ ready: false, reason: "customer_conflict" })
  expect(previewSquareBookingCalendar({ ...base, previous: first.checkpoint, snapshot: { ...snapshot, version: 3, providerCustomerId: "wrong-provider" } }))
    .toEqual({ ready: false, reason: "customer_conflict" })
})

test("fails closed for missing segments, invalid dates, integer overflow, or a foreign checkpoint", () => {
  for (const bad of [{ ...snapshot, segments: [] }, { ...snapshot, segments: [{ durationMinutes: 10 }, { durationMinutes: 20 }] },
    { ...snapshot, startAt: "2027-02-30T18:00:00Z" }, { ...snapshot, version: 2_147_483_648 }]) {
    expect(previewSquareBookingCalendar({ ...base, snapshot: bad })).toEqual({ ready: false, reason: "invalid_snapshot" })
  }
  const foreign = { ...plan().checkpoint, uid: "foreign" }
  expect(previewSquareBookingCalendar({ ...base, previous: foreign })).toEqual({ ready: false, reason: "checkpoint_conflict" })
})
