import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateCartWorkflow } from "@medusajs/medusa/core-flows"

import { checkedContext } from "../../../../../restaurant"

type Body = { location_id?: unknown; fulfillment_mode?: unknown; handoff_detail?: unknown }

// POST /store/carts/:id/restaurant { location_id, fulfillment_mode, handoff_detail? }:
// which kitchen makes this bag and how the shopper gets it (table number for
// dine-in, a car description for curbside). Stored on the cart's metadata,
// which Medusa copies to the order; checkout checks it again.
export async function POST(req: MedusaRequest<Body>, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["id", "completed_at", "metadata"], filters: { id: req.params.id! } })
  const cart = data[0] as { id: string; completed_at?: string | null; metadata?: Record<string, unknown> | null } | undefined
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been ordered.")
  const { context, location } = await checkedContext(req.scope, req.body ?? {})
  await updateCartWorkflow(req.scope).run({ input: { id: cart.id, metadata: { ...(cart.metadata ?? {}), restaurant: context } } })
  res.json({ restaurant: { ...context, location_name: location.name } })
}
