import { MedusaError } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"

import { holdDeliverySlotStep } from "./steps/hold-delivery-slot"

export type HoldDeliverySlotWorkflowInput = { cart_id: string; slot_id: string }

// POST /store/carts/:id/delivery-slot. The postcode comes from the cart's
// shipping address in Medusa, never from the request.
export const holdDeliverySlotWorkflow = createWorkflow("hold-delivery-slot", (input: HoldDeliverySlotWorkflowInput) => {
  const { data: carts } = useQueryGraphStep({
    entity: "cart",
    fields: ["id", "completed_at", "shipping_address.postal_code"],
    filters: { id: input.cart_id },
    options: { throwIfKeyNotFound: true },
  })
  const holdInput = transform({ carts, input }, ({ carts, input }) => {
    const cart = carts[0] as { id: string; completed_at?: string | null; shipping_address?: { postal_code?: string | null } | null }
    if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been ordered.")
    return { cart_id: cart.id, postal_code: cart.shipping_address?.postal_code, slot_id: input.slot_id }
  })
  return new WorkflowResponse(holdDeliverySlotStep(holdInput))
})
