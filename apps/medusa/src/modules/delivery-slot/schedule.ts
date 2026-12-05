// Pure date and capacity rules for white-glove slots. No I/O, so the unit
// specs cover them without a database (src/__tests__/delivery-schedule.unit.spec.ts).

export type ZoneRules = {
  postal_prefixes: string[]
  weekdays: number[]
  lead_days: number
  horizon_days: number
  time_zone: string
}

export type BookingState = {
  cart_id: string
  status: "held" | "confirmed" | "released"
  expires_at: Date | string | null
}

/** "10001", "10001-1234" and " 10001 " all give "10001"; anything else gives null. */
export function normalizePostcode(postcode: string | null | undefined): string | null {
  const match = /^\s*(\d{5})(?:-\d{4})?\s*$/.exec(postcode ?? "")
  return match ? match[1]! : null
}

export function zoneCovers(zone: Pick<ZoneRules, "postal_prefixes">, postcode: string | null | undefined): boolean {
  const zip = normalizePostcode(postcode)
  return zip !== null && zone.postal_prefixes.some((prefix) => zip.startsWith(prefix))
}

/** Today's date (YYYY-MM-DD) in a time zone. */
export function localDate(now: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** 0 = Sunday. The date is a calendar date, so the time zone does not matter here. */
export function weekday(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay()
}

/** Every date a slot in this zone can be booked for, given the current time. */
export function bookableDates(zone: ZoneRules, now: Date): string[] {
  const today = localDate(now, zone.time_zone)
  const dates: string[] = []
  for (let offset = zone.lead_days; offset <= zone.horizon_days; offset++) {
    const date = addDays(today, offset)
    if (zone.weekdays.includes(weekday(date))) dates.push(date)
  }
  return dates
}

export function isBookableDate(zone: ZoneRules, date: string, now: Date): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && bookableDates(zone, now).includes(date)
}

/** A booking takes capacity while it is confirmed, or held and not yet expired. */
export function takesCapacity(booking: BookingState, now: Date): boolean {
  if (booking.status === "confirmed") return true
  if (booking.status !== "held" || !booking.expires_at) return false
  return new Date(booking.expires_at).getTime() > now.getTime()
}

export function remainingCapacity(capacity: number, bookings: BookingState[], now: Date, exceptCartId?: string): number {
  const taken = bookings.filter((b) => b.cart_id !== exceptCartId && takesCapacity(b, now)).length
  return Math.max(0, capacity - taken)
}

const SLOT_ID = /^(dwin_[A-Za-z0-9]+)@(\d{4}-\d{2}-\d{2})$/

/** A slot id is `<window id>@<date>`. */
export function slotId(windowId: string, date: string): string {
  return `${windowId}@${date}`
}

export function parseSlotId(id: string): { window_id: string; slot_date: string } | null {
  const match = SLOT_ID.exec(id)
  return match ? { window_id: match[1]!, slot_date: match[2]! } : null
}

/** Resolve an unambiguous configured window to its two actual instants. */
export function deliveryWindowInstants(
  timeZone: string,
  date: string,
  window: { start_hour: number; end_hour: number },
): { startsAt: string; endsAt: string } | undefined {
  const { start_hour, end_hour } = window
  if (!Number.isInteger(start_hour) || !Number.isInteger(end_hour)
    || start_hour < 0 || end_hour > 24 || start_hour >= end_hour) return undefined
  try {
    const wall = new Intl.DateTimeFormat("en-CA", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit",
    })
    const wallAsUtc = (value: number) => {
      const parts = Object.fromEntries(wall.formatToParts(value).map((p) => [p.type, p.value]))
      return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`)
    }
    const lookup = (hour: number) => {
      const nominal = Date.parse(date + "T00:00:00Z") + hour * 3_600_000
      if (!Number.isFinite(nominal)) return undefined
      const matches = new Set<number>()
      for (const probe of [nominal - 86_400_000, nominal, nominal + 86_400_000]) {
        const instant = nominal - (wallAsUtc(probe) - probe)
        if (wallAsUtc(instant) === nominal) matches.add(instant)
      }
      return matches.size === 1 ? [...matches][0] : undefined
    }
    const start = lookup(start_hour)
    const end = lookup(end_hour)
    if (start === undefined || end === undefined || end - start !== (end_hour - start_hour) * 3_600_000) return undefined
    return { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() }
  } catch (error) {
    if (error instanceof RangeError) return undefined
    throw error
  }
}

/** A configured wall-clock window must still be in the future and must not
 * cross a zone transition that creates a missing/repeated hour. */
export function isRescheduleWindow(
  zone: ZoneRules, date: string, window: { start_hour: number; end_hour: number }, now: Date,
): boolean {
  try {
    if (!isBookableDate(zone, date, now)) return false
    const instants = deliveryWindowInstants(zone.time_zone, date, window)
    return instants !== undefined && Date.parse(instants.startsAt) > now.getTime()
  } catch (error) {
    if (error instanceof RangeError) return false
    throw error
  }
}
