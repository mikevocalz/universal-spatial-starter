import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { addShippingMethodToCartWorkflow, completeCartWorkflow } from "@medusajs/medusa/core-flows"

import { ownDriverOptionIds } from "../../delivery/dispatch"
import { slotId, zoneCovers } from "../../modules/delivery-slot/schedule"
import type { Zone } from "../../modules/delivery-slot/service"
import { confirmCartTickets, undoCartTickets, type ConfirmedCartHold } from "../../ticketing-online"
import { deliverySlots, localDeliveryNotOffered, notOffered, whiteGloveOptionIds, withSlotLock } from "../../white-glove"

type CartShape = {
  id: string
  shipping_address?: { postal_code?: string | null } | null
  shipping_methods?: ({ shipping_option_id?: string | null } | null)[] | null
}

// White-glove is offered only where a delivery zone covers the address.
// Medusa's zip geo zones match one exact postal code per zone together with
// city and province (@medusajs/fulfillment dist/services/fulfillment-module-service.js,
// buildGeoZoneConstraintsFromAddress), so ZIP-prefix coverage lives in the
// delivery-slot module and is enforced here.
// Hook: @medusajs/core-flows dist/cart/workflows/add-shipping-method-to-cart.js,
// createHook("validate", { input, cart }).
addShippingMethodToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  const ids = (input.options ?? []).map((o) => o.id)
  const postcode = (cart as CartShape).shipping_address?.postal_code
  const whiteGlove = await whiteGloveOptionIds(container, ids)
  if (whiteGlove.size && !(await deliverySlots(container).zoneForPostcode(postcode))) throw notOffered()
  // Local delivery by the store's own drivers covers the same zones (src/delivery/dispatch.ts).
  const ownDriver = await ownDriverOptionIds(container, ids)
  if (ownDriver.size && !(await deliverySlots(container).zoneForPostcode(postcode))) throw localDeliveryNotOffered()
})

type Confirmed = { id: string; expires_at: Date | string | null } | null
type Compensation = { slot: Confirmed; tickets: ConfirmedCartHold[] }

async function confirmWhiteGloveSlot(container: MedusaContainer, c: CartShape): Promise<Confirmed> {
  const whiteGlove = await whiteGloveOptionIds(container, (c.shipping_methods ?? []).map((m) => m?.shipping_option_id))
  if (!whiteGlove.size) return null
  const service = deliverySlots(container)
  const booking = await service.activeBookingForCart(c.id)
  if (!booking) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Choose a delivery slot for white-glove delivery.")
  }
  if (booking.status === "confirmed") return null
  const [window] = await service.listDeliveryWindows({ id: booking.window_id })
  const [zone] = window ? ((await service.listDeliveryZones({ id: window.zone_id })) as unknown as Zone[]) : []
  if (!zone || !zoneCovers(zone, c.shipping_address?.postal_code)) throw notOffered()

  return await withSlotLock(container, slotId(booking.window_id, booking.slot_date), async () => {
    const [current] = await service.listDeliveryBookings({ id: booking.id })
    if (!current || current.status !== "held" || !current.expires_at || new Date(current.expires_at).getTime() <= Date.now()) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your delivery slot hold has expired. Choose a slot again.")
    }
    await service.updateDeliveryBookings({ id: current.id, status: "confirmed", expires_at: null })
    return { id: current.id, expires_at: current.expires_at }
  })
}

// A held slot is confirmed with the order. completeCartWorkflow's `validate`
// hook runs inside the workflow, before the order is created and before
// payment is authorised (dist/cart/workflows/complete-cart.js:342), so the
// confirmation is compensated when anything after it fails: a declined
// payment puts the hold back as it was, and the shopper can retry while it
// lasts. The order id is attached by the order.placed subscriber
// (src/subscribers/delivery-slot-order.ts).
//
// The hook takes one handler, so it also confirms the cart's ticket holds
// (src/ticketing-online.ts) under the same rule: confirmed here, put back by
// the compensation, sold by the order.placed subscriber
// (src/subscribers/ticketing-order.ts).
completeCartWorkflow.hooks.validate(
  async ({ cart }, { container }) => {
    const c = cart as CartShape
    // The address may have changed since local delivery was chosen.
    const ownDriver = await ownDriverOptionIds(container, (c.shipping_methods ?? []).map((m) => m?.shipping_option_id))
    if (ownDriver.size && !(await deliverySlots(container).zoneForPostcode(c.shipping_address?.postal_code))) throw localDeliveryNotOffered()
    const tickets = await confirmCartTickets(container, c.id)
    let slot: Confirmed
    try {
      slot = await confirmWhiteGloveSlot(container, c)
    } catch (error) {
      await undoCartTickets(container, tickets)
      throw error
    }
    return new StepResponse(undefined, { slot, tickets } as Compensation)
  },
  async (compensation: Compensation | undefined, { container }) => {
    if (!compensation) return
    await undoCartTickets(container, compensation.tickets ?? [])
    const confirmed = compensation.slot
    if (!confirmed) return
    await deliverySlots(container).updateDeliveryBookings({
      id: confirmed.id,
      status: "held",
      expires_at: confirmed.expires_at ? new Date(confirmed.expires_at) : null,
    })
  },
)
