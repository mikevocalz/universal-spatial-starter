import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

import { DELIVERY_SLOT_MODULE } from "./modules/delivery-slot"
import { slotId, zoneCovers } from "./modules/delivery-slot/schedule"
import type { Zone } from "./modules/delivery-slot/service"
import type DeliverySlotModuleService from "./modules/delivery-slot/service"

/** The shipping option type code the seed gives the white-glove option (src/scripts/seed.ts, STORE.whiteGlove). */
export const WHITE_GLOVE_CODE = "white-glove"

export const notOffered = () =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, "White-glove delivery is offered in New York City only. Choose parcel delivery for this address.")

export const localDeliveryNotOffered = () =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, "Local delivery isn't available at this address. Choose parcel delivery instead.")

export function deliverySlots(container: MedusaContainer): DeliverySlotModuleService {
  return container.resolve<DeliverySlotModuleService>(DELIVERY_SLOT_MODULE)
}

/**
 * The lock every read-then-write on one slot's capacity takes (Locking Module,
 * @medusajs/types dist/locking/index.d.ts, execute takes one key or several).
 * With a cart id it also locks the cart, so parallel requests from one bag
 * for different slots cannot each miss the others and hold them all.
 */
export function withSlotLock<T>(container: MedusaContainer, slotId: string, job: () => Promise<T>, cartId?: string): Promise<T> {
  return withDeliverySlotLocks(container, [slotId], job, cartId)
}

export function withDeliverySlotLocks<T>(container: MedusaContainer, slotIds: readonly string[], job: () => Promise<T>, cartId?: string): Promise<T> {
  const keys = [...new Set(slotIds.map((id) => `delivery-slot:${id}`))]
  if (cartId) keys.unshift(`delivery-cart:${cartId}`)
  return container.resolve(Modules.LOCKING).execute(keys, job, { timeout: 5 })
}

/** Which of these shipping option ids are white-glove, by their type code. */
export async function whiteGloveOptionIds(container: MedusaContainer, optionIds: (string | null | undefined)[]): Promise<Set<string>> {
  const ids = [...new Set(optionIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return new Set()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "shipping_option", fields: ["id", "type.code"], filters: { id: ids } })
  return new Set(
    (data as { id: string; type?: { code?: string } | null }[]).filter((o) => o.type?.code === WHITE_GLOVE_CODE).map((o) => o.id),
  )
}

type CartShape = {
  id: string
  shipping_address?: { postal_code?: string | null } | null
  shipping_methods?: ({ shipping_option_id?: string | null } | null)[] | null
}

/**
 * White-glove is offered only where a delivery zone covers the address.
 * Medusa's zip geo zones match one exact postal code per zone together with
 * city and province (@medusajs/fulfillment dist/services/fulfillment-module-service.js,
 * buildGeoZoneConstraintsFromAddress), so ZIP-prefix coverage lives in the
 * delivery-slot module and is enforced when the method is added
 * (src/workflows/hooks/checkout-guards.ts).
 */
export async function assertWhiteGloveOffered(container: MedusaContainer, optionIds: string[], cart: unknown): Promise<void> {
  const whiteGlove = await whiteGloveOptionIds(container, optionIds)
  if (!whiteGlove.size) return
  const postcode = (cart as CartShape).shipping_address?.postal_code
  if (!(await deliverySlots(container).zoneForPostcode(postcode))) throw notOffered()
}

export type ConfirmedSlot = { id: string; expires_at: Date | string | null } | null

/**
 * Confirms the slot a white-glove bag holds as the order is placed. Runs in
 * completeCartWorkflow's validate hook, before the order is created and
 * before payment is authorised, so the confirmation is undone
 * (restoreWhiteGloveSlot) when anything after it fails: a declined payment
 * puts the hold back as it was, and the shopper can retry while it lasts. The
 * order id is attached by the order.placed subscriber
 * (src/subscribers/delivery-slot-order.ts).
 */
export async function confirmWhiteGloveSlot(container: MedusaContainer, cart: unknown): Promise<ConfirmedSlot> {
  const c = cart as CartShape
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

export async function restoreWhiteGloveSlot(container: MedusaContainer, confirmed: ConfirmedSlot | undefined): Promise<void> {
  if (!confirmed) return
  await deliverySlots(container).updateDeliveryBookings({
    id: confirmed.id,
    status: "held",
    expires_at: confirmed.expires_at ? new Date(confirmed.expires_at) : null,
  })
}
