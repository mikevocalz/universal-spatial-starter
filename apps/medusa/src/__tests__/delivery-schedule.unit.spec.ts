import {
  addDays,
  bookableDates,
  isBookableDate,
  localDate,
  normalizePostcode,
  parseSlotId,
  remainingCapacity,
  slotId,
  takesCapacity,
  weekday,
  zoneCovers,
} from "../modules/delivery-slot/schedule"
import { STORE } from "../scripts/seed"

const zone = {
  ...STORE.deliveryZone,
  postal_prefixes: [...STORE.deliveryZone.postal_prefixes],
  weekdays: [...STORE.deliveryZone.weekdays],
}

describe("white-glove coverage", () => {
  it("covers ZIP prefixes 100 to 104 and 110 to 116 only", () => {
    for (const zip of ["10001", "10282", "10301", "10451", "11201", "11368", "11436", "11697", "10001-2345"]) expect(zoneCovers(zone, zip)).toBe(true)
    for (const zip of ["10501", "10901", "10599", "11701", "07030", "94103", "1000", "100010", "", null]) expect(zoneCovers(zone, zip)).toBe(false)
  })

  it("normalises a ZIP+4 and refuses anything that is not a US ZIP", () => {
    expect(normalizePostcode(" 10001-1234 ")).toBe("10001")
    expect(normalizePostcode("SW1A 1AA")).toBeNull()
  })
})

describe("bookable dates", () => {
  // Friday 2026-11-27, 23:30 in New York, which is already Saturday in UTC.
  const now = new Date("2026-11-28T04:30:00Z")

  it("uses the zone's own calendar day", () => {
    expect(localDate(now, "America/New_York")).toBe("2026-11-27")
    expect(localDate(now, "UTC")).toBe("2026-11-28")
  })

  it("starts two days out, ends thirty days out, and skips Sundays", () => {
    const dates = bookableDates(zone, now)
    // Two days out from Friday the 27th is Sunday the 29th, which is skipped.
    expect(dates[0]).toBe("2026-11-30")
    // Thirty days out is Sunday 27 December, so the last day is Saturday the 26th.
    expect(addDays("2026-11-27", 30)).toBe("2026-12-27")
    expect(dates.at(-1)).toBe("2026-12-26")
    // 2026-11-29 to 2026-12-27 is 29 days, of which 4 are Sundays.
    expect(dates).toHaveLength(24)
    expect(dates.every((d) => weekday(d) !== 0)).toBe(true)
    expect(isBookableDate(zone, "2026-12-01", now)).toBe(true)
    expect(isBookableDate(zone, "2026-12-06", now)).toBe(false) // a Sunday
    expect(isBookableDate(zone, "2027-01-15", now)).toBe(false) // past the horizon
    expect(isBookableDate(zone, "not-a-date", now)).toBe(false)
  })
})

describe("capacity", () => {
  const now = new Date("2026-12-01T15:00:00Z")
  const later = new Date(now.getTime() + 10 * 60_000)
  const earlier = new Date(now.getTime() - 1)

  it("counts confirmed bookings and live holds, not expired or released ones", () => {
    expect(takesCapacity({ cart_id: "a", status: "confirmed", expires_at: null }, now)).toBe(true)
    expect(takesCapacity({ cart_id: "a", status: "held", expires_at: later }, now)).toBe(true)
    expect(takesCapacity({ cart_id: "a", status: "held", expires_at: earlier }, now)).toBe(false)
    expect(takesCapacity({ cart_id: "a", status: "held", expires_at: null }, now)).toBe(false)
    expect(takesCapacity({ cart_id: "a", status: "released", expires_at: later }, now)).toBe(false)
  })

  it("leaves a cart's own hold open to it and never goes below zero", () => {
    const bookings = [
      { cart_id: "a", status: "held" as const, expires_at: later.toISOString() },
      { cart_id: "b", status: "confirmed" as const, expires_at: null },
    ]
    expect(remainingCapacity(4, bookings, now)).toBe(2)
    expect(remainingCapacity(4, bookings, now, "a")).toBe(3)
    expect(remainingCapacity(1, bookings, now)).toBe(0)
  })
})

describe("slot ids", () => {
  it("round-trips a window and a date, and refuses anything else", () => {
    expect(parseSlotId(slotId("dwin_01ABC", "2026-12-01"))).toEqual({ window_id: "dwin_01ABC", slot_date: "2026-12-01" })
    expect(parseSlotId("dwin_01ABC@2026-12-1")).toBeNull()
    expect(parseSlotId("prod_01ABC@2026-12-01")).toBeNull()
    expect(parseSlotId("dwin_01ABC@2026-12-01;drop")).toBeNull()
  })
})
