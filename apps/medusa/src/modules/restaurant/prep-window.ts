import { MedusaError } from "@medusajs/framework/utils"
import type { FulfillmentMode } from "./menu"

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const UTC_MILLIS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/

export function pickupInstant(value: unknown): string | undefined {
  if (typeof value !== "string" || !UTC_MILLIS.test(value)) return undefined
  const time = new Date(value)
  return Number.isFinite(time.getTime()) && time.toISOString() === value ? value : undefined
}

export function assertPickupSchedule(value: unknown, mode: FulfillmentMode, prepMinutes: number, now = new Date()): string | undefined {
  if (value == null) return undefined
  const instant = pickupInstant(value)
  if (!instant) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose a valid pickup time.")
  if (mode !== "pickup" && mode !== "curbside" && mode !== "takeout") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order can only be scheduled for pickup, takeout or curbside.")
  }
  const delta = Date.parse(instant) - now.getTime()
  if (delta <= 0 || delta < prepMinutes * MINUTE) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "That pickup time is too soon for this order. Choose a later time.")
  }
  if (delta > DAY) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Choose a pickup time within the next 24 hours.")
  return instant
}

export function leadMinutes(defaultMinutes: number, items: readonly { prep_minutes: number | null }[]): number {
  return Math.max(defaultMinutes, ...items.map(({ prep_minutes }) => prep_minutes ?? defaultMinutes))
}

export function kitchenPrepTimes(scheduledAt: string | undefined, prepMinutes: number, received: Date) {
  const promised = scheduledAt ? new Date(scheduledAt) : new Date(received.getTime() + prepMinutes * MINUTE)
  return { promised_at: promised, prep_not_before: scheduledAt ? new Date(promised.getTime() - prepMinutes * MINUTE) : null }
}

export function waitingToStart(prepNotBefore: Date | string | null | undefined, now: Date): boolean {
  return prepNotBefore != null && new Date(prepNotBefore).getTime() > now.getTime()
}
