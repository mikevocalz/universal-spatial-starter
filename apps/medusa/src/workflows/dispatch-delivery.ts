import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { dispatchOrder } from "../delivery/dispatch"

export type DispatchDeliveryWorkflowInput = { order_id: string }

// No compensation on purpose: an opened delivery is never removed
// automatically. A failure to create the Medusa fulfillment stays on the
// dispatch as last_error for staff to retry from the queue.
const dispatchOrderDeliveryStep = createStep("dispatch-order-delivery", async (input: DispatchDeliveryWorkflowInput, { container }) => {
  const result = await dispatchOrder(container, input.order_id)
  return new StepResponse(result.map((d) => ({ id: d.id, provider: d.provider, state: d.state })))
})

/** Opens the own-driver delivery for each local delivery method on an order, once. */
export const dispatchDeliveryWorkflow = createWorkflow("dispatch-delivery", (input: DispatchDeliveryWorkflowInput) => {
  return new WorkflowResponse(dispatchOrderDeliveryStep(input))
})
