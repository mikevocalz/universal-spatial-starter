import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { updateCartWorkflow } from "@medusajs/medusa/core-flows"

import { writableRestaurantCart } from "../../restaurant-cart-access"

import { checkedContext } from "../../../../../restaurant"

type Body = { location_id?: unknown; fulfillment_mode?: unknown; handoff_detail?: unknown; scheduled_for?: unknown }

// POST /store/carts/:id/restaurant { location_id, fulfillment_mode, handoff_detail?, scheduled_for? }:
// which kitchen makes this bag and how the shopper gets it (table number for
// dine-in, a car description for curbside). Stored on the cart's metadata,
// which Medusa copies to the order; checkout checks it again.
export async function POST(req: MedusaRequest<Body>, res: MedusaResponse) {
  const cart = await writableRestaurantCart(req, req.params.id)
  const { context, location } = await checkedContext(req.scope, req.body ?? {})
  await updateCartWorkflow(req.scope).run({ input: { id: cart.id, metadata: { ...(cart.metadata ?? {}), restaurant: context } } })
  res.set("Cache-Control", "private, no-store")
  res.json({ restaurant: { ...context, location_name: location.name } })
}
