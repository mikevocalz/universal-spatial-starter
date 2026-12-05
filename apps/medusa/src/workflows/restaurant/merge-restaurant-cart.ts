// Keep the two Medusa mutations in one compensating workflow. The delete
// must depend on a successful add; otherwise sibling steps can run in parallel.
import { createHash } from "node:crypto"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow, deleteLineItemsWorkflow } from "@medusajs/medusa/core-flows"

type Input = {
  destination: { cart_id: string; items: { variant_id: string; quantity: number; unit_price?: number; metadata?: Record<string, unknown> }[] }
  source: { cart_id: string; ids: string[] }
}

// An unfinished source move must prevent another add, even after a process
// restart or if the shopper has changed the destination cart. The workflow
// engine clears a finished or fully compensated checkpoint.
export function restaurantCartMergeTransactionId(sourceId: string) {
  return `restaurant-cart-merge-${createHash("sha256").update(sourceId).digest("hex")}`
}

export const mergeRestaurantCartWorkflow = createWorkflow(
  { name: "merge-restaurant-cart", store: true },
  (input: Input) => {
    const added = addToCartWorkflow.runAsStep({ input: input.destination })
    const deleteInput = transform({ source: input.source, added }, ({ source }) => source)
    const removed = deleteLineItemsWorkflow.runAsStep({ input: deleteInput })
    return new WorkflowResponse(removed)
  }
)
