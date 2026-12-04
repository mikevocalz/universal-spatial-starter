import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

import { DELIVERY_SLOT_MODULE } from "./modules/delivery-slot"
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
  const keys = cartId ? [`delivery-cart:${cartId}`, `delivery-slot:${slotId}`] : `delivery-slot:${slotId}`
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
