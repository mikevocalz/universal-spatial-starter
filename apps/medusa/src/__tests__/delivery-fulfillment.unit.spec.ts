import { actionsFor, formatAt, parseLimit, timelineLabel } from "../admin/components/delivery/delivery-copy"
import { readProof } from "../delivery/own-driver"
import { deliveryFulfillmentProviders, providerAvailability } from "../fulfillment-providers"
import { cancelRule, decideTransition, isDispatchState } from "../modules/delivery-dispatch/states"

describe("provider gating", () => {
  it("always keeps Medusa's manual provider and adds own drivers only when switched on", () => {
    expect(deliveryFulfillmentProviders({}).map((p) => p.id)).toEqual(["manual"])
    expect(deliveryFulfillmentProviders({ DELIVERY_OWN_DRIVER_ENABLED: "yes" }).map((p) => p.id)).toEqual(["manual"])
    expect(deliveryFulfillmentProviders({ DELIVERY_OWN_DRIVER_ENABLED: "true" }).map((p) => p.id)).toEqual(["manual", "own-driver"])
  })

  it("names the missing setting", () => {
    expect(providerAvailability({})).toEqual([
      { provider: "manual", enabled: true, missing: [] },
      { provider: "own-driver", enabled: false, missing: ["DELIVERY_OWN_DRIVER_ENABLED"] },
    ])
  })
})

describe("dispatch state machine", () => {
  it("moves forward only", () => {
    expect(decideTransition("awaiting_assignment", "assigned")).toBe("apply")
    expect(decideTransition("assigned", "delivered")).toBe("apply")
    expect(decideTransition("picked_up", "assigned")).toBe("stale")
    expect(decideTransition("picked_up", "picked_up")).toBe("unchanged")
  })

  it("treats delivered and cancelled as final, and refuses a cancel after collection", () => {
    expect(decideTransition("delivered", "picked_up")).toBe("stale")
    expect(decideTransition("cancelled", "assigned")).toBe("stale")
    expect(decideTransition("assigned", "cancelled")).toBe("apply")
    expect(decideTransition("picked_up", "cancelled")).toBe("stale")
    expect(cancelRule("assigned")).toEqual({ cancellable: true })
    expect(cancelRule("picked_up")).toMatchObject({ cancellable: false })
    expect(cancelRule("delivered")).toMatchObject({ cancellable: false })
  })

  it("knows its states", () => {
    expect(isDispatchState("assigned")).toBe(true)
    expect(isDispatchState("ambiguous")).toBe(false)
  })
})

describe("proof of delivery", () => {
  const now = new Date("2026-12-04T15:00:00Z")

  it("stores the instant in UTC from a time with an offset", () => {
    expect(readProof({ recipient_name: " A. Guest ", delivered_at: "2026-12-04T09:30:00-05:00", note: " porch " }, now)).toEqual({
      recipient_name: "A. Guest",
      delivered_at: "2026-12-04T14:30:00.000Z",
      note: "porch",
    })
  })

  it("uses the server's time when staff give none", () => {
    expect(readProof({ recipient_name: "A. Guest" }, now)).toEqual({ recipient_name: "A. Guest", delivered_at: "2026-12-04T15:00:00.000Z" })
  })

  it("refuses a time before the driver's last recorded step", () => {
    expect(() => readProof({ recipient_name: "A", delivered_at: "2026-12-04T13:00:00Z" }, now, new Date("2026-12-04T14:00:00Z"))).toThrow("before the driver's last")
  })

  it("refuses a missing name, a time with no zone, and a time in the future", () => {
    expect(() => readProof({ delivered_at: "2026-12-04T14:00:00Z" }, now)).toThrow("who received")
    expect(() => readProof({ recipient_name: "A", delivered_at: "2026-12-04T14:00:00" }, now)).toThrow("time zone")
    expect(() => readProof({ recipient_name: "A", delivered_at: "2026-12-04T16:00:00Z" }, now)).toThrow("in the future")
    expect(() => readProof(null, now)).toThrow("who received")
  })
})

describe("delivery screen helpers", () => {
  const base = { driver_id: null, fulfillment_id: "ful_1", cancel: { cancellable: true, reason: null } } as const

  it("offers only the next steps a delivery allows", () => {
    expect(actionsFor({ ...base, state: "awaiting_assignment" })).toEqual({ retry: false, assign: true, collected: false, delivered: false, cancel: true })
    expect(actionsFor({ ...base, state: "assigned", driver_id: "ddrv_1" })).toEqual({ retry: false, assign: true, collected: true, delivered: true, cancel: true })
    expect(actionsFor({ ...base, state: "picked_up", driver_id: "ddrv_1", cancel: { cancellable: false, reason: "x" } })).toEqual({
      retry: false,
      assign: false,
      collected: false,
      delivered: true,
      cancel: false,
    })
    expect(actionsFor({ ...base, state: "awaiting_assignment", fulfillment_id: null }).retry).toBe(true)
    expect(actionsFor({ ...base, state: "awaiting_assignment", fulfillment_id: null }).assign).toBe(false)
  })

  it("says why a timeline step did not apply", () => {
    expect(timelineLabel({ status: "delivered", at: null, applied: true, note: null, actor_id: null })).toBe("Delivered")
    expect(timelineLabel({ status: "picked_up", at: null, applied: false, note: "stale", actor_id: null })).toBe("Collected. Not applied: already further along")
    expect(timelineLabel({ status: "assigned", at: null, applied: true, note: "reassigned", actor_id: null })).toBe("Reassigned")
  })

  it("shows times in the delivery zone and validates the driver limit", () => {
    expect(formatAt("2026-12-04T14:30:00Z", "America/New_York", "en-US")).toMatch(/^Dec 4, 2026, 9:30\sAM$/)
    expect(formatAt(null, "America/New_York")).toBe("")
    expect(parseLimit("3")).toBe(3)
    expect(parseLimit("0")).toBeNull()
    expect(parseLimit("2.5")).toBeNull()
    expect(parseLimit("21")).toBeNull()
  })
})
