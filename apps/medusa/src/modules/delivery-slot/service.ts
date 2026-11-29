import { MedusaService } from "@medusajs/framework/utils"

import { DeliveryBooking } from "./models/delivery-booking"
import { DeliveryWindow } from "./models/delivery-window"
import { DeliveryZone } from "./models/delivery-zone"
import { bookableDates, remainingCapacity, slotId, zoneCovers, type BookingState, type ZoneRules } from "./schedule"

export type Zone = ZoneRules & { id: string; name: string; hold_minutes: number }
export type Window = { id: string; zone_id: string; label: string; start_hour: number; end_hour: number; capacity: number }
export type Booking = BookingState & { id: string; window_id: string; slot_date: string; order_id: string | null }

export type Slot = {
  id: string
  date: string
  window: { id: string; label: string; start_hour: number; end_hour: number }
  remaining: number
}

// CRUD methods (listDeliveryZones, createDeliveryBookings, ...) come from
// MedusaService (Medusa docs, "Service Factory":
// https://docs.medusajs.com/learn/fundamentals/modules/service-factory).
// Holding a slot needs a lock around the capacity check, so it lives in the
// hold workflow step (src/workflows/steps/hold-delivery-slot.ts), not here.
class DeliverySlotModuleService extends MedusaService({ DeliveryZone, DeliveryWindow, DeliveryBooking }) {
  async zoneForPostcode(postcode: string | null | undefined): Promise<Zone | null> {
    const zones = (await this.listDeliveryZones({})) as unknown as Zone[]
    return zones.find((zone) => zoneCovers(zone, postcode)) ?? null
  }

  async listWindows(zoneId: string): Promise<Window[]> {
    const windows = (await this.listDeliveryWindows({ zone_id: zoneId })) as unknown as Window[]
    return windows.sort((a, b) => a.start_hour - b.start_hour)
  }

  async bookingsFor(windowIds: string[], dates: string[]): Promise<Booking[]> {
    if (!windowIds.length || !dates.length) return []
    return (await this.listDeliveryBookings({ window_id: windowIds, slot_date: dates, status: ["held", "confirmed"] })) as unknown as Booking[]
  }

  /** Every bookable slot for a postcode, with what is left of its capacity. A slot the cart already holds counts as open to it. */
  async availability(postcode: string | null | undefined, now: Date, cartId?: string): Promise<{ zone: Zone | null; slots: Slot[] }> {
    const zone = await this.zoneForPostcode(postcode)
    if (!zone) return { zone: null, slots: [] }
    const windows = await this.listWindows(zone.id)
    const dates = bookableDates(zone, now)
    const bookings = await this.bookingsFor(windows.map((w) => w.id), dates)
    const slots: Slot[] = []
    for (const date of dates) {
      for (const window of windows) {
        const taken = bookings.filter((b) => b.window_id === window.id && b.slot_date === date)
        slots.push({
          id: slotId(window.id, date),
          date,
          window: { id: window.id, label: window.label, start_hour: window.start_hour, end_hour: window.end_hour },
          remaining: remainingCapacity(window.capacity, taken, now, cartId),
        })
      }
    }
    return { zone, slots }
  }

  /** The cart's held or confirmed booking, if any. */
  async activeBookingForCart(cartId: string): Promise<Booking | null> {
    const [booking] = (await this.listDeliveryBookings({ cart_id: cartId, status: ["held", "confirmed"] }, { order: { created_at: "DESC" } })) as unknown as Booking[]
    return booking ?? null
  }
}

export default DeliverySlotModuleService
