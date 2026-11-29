import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { holdDeliverySlotWorkflow } from "../../../../../workflows/hold-delivery-slot"

// POST /store/carts/:id/delivery-slot { slot_id }: hold a white-glove slot
// for this bag. Medusa's own store cart routes treat the cart id as the
// bearer of access in the same way.
export async function POST(req: MedusaRequest<{ slot_id?: unknown }>, res: MedusaResponse) {
  const slotId = req.body?.slot_id
  if (typeof slotId !== "string" || !slotId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "slot_id is required.")
  const { result } = await holdDeliverySlotWorkflow(req.scope).run({ input: { cart_id: req.params.id!, slot_id: slotId } })
  res.json({ hold: result })
}
