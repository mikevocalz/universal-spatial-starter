import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { dispatchOrder } from "../delivery/dispatch"

export type DispatchDeliveryWorkflowInput = { order_id: string }

// No compensation on purpose: a courier that was booked is never cancelled
// automatically, because cancelling can cost a fee and is a staff decision
// (src/api/admin/delivery-dispatches/[id]/cancel). A failure after booking
// leaves the dispatch in the queue with its last_error.
const dispatchOrderDeliveryStep = createStep("dispatch-order-delivery", async (input: DispatchDeliveryWorkflowInput, { container }) => {
  const result = await dispatchOrder(container, input.order_id)
  return new StepResponse(result.map((d) => ({ id: d.id, provider: d.provider, state: d.state })))
})

/** Books the courier (or opens the own-driver job) for each delivery method on an order, once. */
export const dispatchDeliveryWorkflow = createWorkflow("dispatch-delivery", (input: DispatchDeliveryWorkflowInput) => {
  return new WorkflowResponse(dispatchOrderDeliveryStep(input))
})
