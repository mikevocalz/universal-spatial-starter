import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { deliverySlots } from "../../../../../white-glove"

// GET /store/carts/:id/delivery-slots: the white-glove slots for the cart's
// shipping address. Outside every zone it answers `available: false` with a
// reason, so checkout can say so before payment (DECISIONS 7).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph(
    { entity: "cart", fields: ["id", "shipping_address.postal_code"], filters: { id: req.params.id } },
    { throwIfKeyNotFound: true },
  )
  const cart = data[0] as { id: string; shipping_address?: { postal_code?: string | null } | null }
  const { zone, slots } = await deliverySlots(req.scope).availability(cart.shipping_address?.postal_code, new Date(), cart.id)
  if (!zone) {
    res.json({ available: false, reason: "White-glove delivery is offered in New York City only.", zone: null, slots: [] })
    return
  }
  const hold = await deliverySlots(req.scope).activeBookingForCart(cart.id)
  res.json({
    available: true,
    zone: { id: zone.id, name: zone.name, hold_minutes: zone.hold_minutes },
    hold: hold ? { id: hold.id, slot_id: `${hold.window_id}@${hold.slot_date}`, status: hold.status, expires_at: hold.expires_at } : null,
    slots,
  })
}
