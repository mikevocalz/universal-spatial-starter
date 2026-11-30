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
    fields: ["id", "completed_at", "shipping_address.postal_code", "items.id", "shipping_methods.shipping_option_id"],
    filters: { id: input.cart_id },
    options: { throwIfKeyNotFound: true },
  })
  const holdInput = transform({ carts, input }, ({ carts, input }) => {
    const cart = carts[0] as {
      id: string
      completed_at?: string | null
      shipping_address?: { postal_code?: string | null } | null
      items?: unknown[] | null
      shipping_methods?: ({ shipping_option_id?: string | null } | null)[] | null
    }
    if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been ordered.")
    // Holding a slot takes a crew's place for 30 minutes, so only a bag that
    // could check out with white-glove may hold one (security review S2).
    if (!cart.items?.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Add something to the bag before choosing a delivery slot.")
    return {
      cart_id: cart.id,
      postal_code: cart.shipping_address?.postal_code,
      slot_id: input.slot_id,
      shipping_option_ids: (cart.shipping_methods ?? []).map((m) => m?.shipping_option_id ?? null),
    }
  })
  return new WorkflowResponse(holdDeliverySlotStep(holdInput))
})
