import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { isBookableDate, parseSlotId, remainingCapacity, slotId } from "../../modules/delivery-slot/schedule"
import type { Booking, Window, Zone } from "../../modules/delivery-slot/service"
import { deliverySlots, notOffered, whiteGloveOptionIds, withSlotLock } from "../../white-glove"

export type HoldDeliverySlotInput = {
  cart_id: string
  postal_code: string | null | undefined
  slot_id: string
  shipping_option_ids: (string | null)[]
  now?: Date
}

type Compensation = { created: string; restored: { id: string; expires_at: Date | string | null }[] }

/**
 * Holds one white-glove slot for a cart. The capacity check and the insert
 * run under one Locking Module lock per slot, so two bags cannot both take
 * the last place. A cart holds at most one slot: holding another releases the
 * first, and holding the same slot again returns the live hold without
 * extending it. Compensation removes the new hold and restores the old one.
 */
export const holdDeliverySlotStep = createStep(
  "hold-delivery-slot",
  async (input: HoldDeliverySlotInput, { container }) => {
    const now = input.now ?? new Date()
    const service = deliverySlots(container)
    const parsed = parseSlotId(input.slot_id)
    if (!parsed) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That delivery slot does not exist.")

    const [window] = (await service.listDeliveryWindows({ id: parsed.window_id })) as unknown as Window[]
    const zone = window ? ((await service.listDeliveryZones({ id: window.zone_id })) as unknown as Zone[])[0] : undefined
    if (!window || !zone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That delivery slot does not exist.")
    if (!(await whiteGloveOptionIds(container, input.shipping_option_ids)).size) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Choose white-glove delivery before choosing a slot.")
    }
    if ((await service.zoneForPostcode(input.postal_code))?.id !== zone.id) throw notOffered()
    if (!isBookableDate(zone, parsed.slot_date, now)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "That delivery date can no longer be booked. Choose another slot.")
    }

    return await withSlotLock(container, slotId(window.id, parsed.slot_date), async () => {
      const previous = (await service.listDeliveryBookings({ cart_id: input.cart_id, status: "held" })) as unknown as Booking[]
      const same = previous.find(
        (b) => b.window_id === window.id && b.slot_date === parsed.slot_date && b.expires_at && new Date(b.expires_at).getTime() > now.getTime(),
      )
      if (same) {
        // Re-holding never extends the hold, so a script cannot pin a slot forever.
        return new StepResponse(
          { id: same.id, slot_id: slotId(window.id, parsed.slot_date), date: parsed.slot_date, window: window.label, expires_at: new Date(same.expires_at!) },
          undefined as Compensation | undefined,
        )
      }
      const taken = await service.bookingsFor([window.id], [parsed.slot_date])
      if (remainingCapacity(window.capacity, taken, now, input.cart_id) <= 0) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "That delivery slot is full. Choose another slot.")
      }
      if (previous.length) await service.updateDeliveryBookings(previous.map((b) => ({ id: b.id, status: "released" as const })))
      const expires_at = new Date(now.getTime() + zone.hold_minutes * 60_000)
      const created = (await service.createDeliveryBookings({
        window_id: window.id,
        slot_date: parsed.slot_date,
        cart_id: input.cart_id,
        status: "held",
        expires_at,
      })) as unknown as Booking
      const compensation: Compensation | undefined = { created: created.id, restored: previous.map((b) => ({ id: b.id, expires_at: b.expires_at })) }
      return new StepResponse(
        { id: created.id, slot_id: slotId(window.id, parsed.slot_date), date: parsed.slot_date, window: window.label, expires_at },
        compensation,
      )
    }, input.cart_id)
  },
  async (compensation: Compensation | undefined, { container }) => {
    if (!compensation) return
    const service = deliverySlots(container)
    await service.deleteDeliveryBookings([compensation.created])
    if (compensation.restored.length) {
      await service.updateDeliveryBookings(
        compensation.restored.map((b) => ({ id: b.id, status: "held" as const, expires_at: b.expires_at ? new Date(b.expires_at) : null })),
      )
    }
  },
)
