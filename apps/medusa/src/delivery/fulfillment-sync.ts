// Keeps Medusa's fulfillment in step with a dispatch: shipped when the driver
// collects the order, delivered when it arrives, cancelled when the job is.
// Each step reads the fulfillment first, so repeating it changes nothing.
//
// Customer messages come from Medusa's own events: createOrderShipmentWorkflow
// emits shipment.created and markOrderFulfillmentAsDeliveredWorkflow emits
// delivery.created, which src/subscribers/fulfillment-notification-capture.ts
// turns into "out for delivery" and "delivered" in the notification outbox,
// once per fulfillment.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  cancelOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import type { DispatchState } from "../modules/delivery-dispatch/states"

type FulfillmentRow = {
  id: string
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
  items?: { line_item_id?: string | null; quantity: number }[] | null
}

async function fulfillment(container: MedusaContainer, id: string): Promise<FulfillmentRow | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "shipped_at", "delivered_at", "canceled_at", "items.line_item_id", "items.quantity"],
    filters: { id },
  })
  const row: FulfillmentRow | undefined = data[0]
  return row
}

async function ensureCancelled(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  if (!dispatch.fulfillment_id) return
  const f = await fulfillment(container, dispatch.fulfillment_id)
  if (!f || f.canceled_at || f.shipped_at) return
  await cancelOrderFulfillmentWorkflow(container).run({ input: { order_id: dispatch.order_id, fulfillment_id: f.id } })
}

/** The dispatch's fulfillment, refusing one that is missing or was cancelled elsewhere (an order page cancel). */
async function liveFulfillment(container: MedusaContainer, dispatch: Dispatch): Promise<FulfillmentRow> {
  const f = dispatch.fulfillment_id ? await fulfillment(container, dispatch.fulfillment_id) : undefined
  if (!f || f.canceled_at) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order's fulfillment was cancelled in Medusa. Cancel the delivery here too, or create a new fulfillment for the order.")
  }
  return f
}

async function ensureShipped(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  const f = await liveFulfillment(container, dispatch)
  if (f.shipped_at) return
  await createOrderShipmentWorkflow(container).run({
    input: { order_id: dispatch.order_id, fulfillment_id: f.id, items: (f.items ?? []).flatMap((i) => (i.line_item_id ? [{ id: i.line_item_id, quantity: i.quantity }] : [])) },
  })
}

async function ensureDelivered(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  await ensureShipped(container, dispatch)
  const f = await liveFulfillment(container, dispatch)
  if (f.delivered_at) return
  await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: dispatch.order_id, fulfillmentId: f.id } })
}

/** Moves Medusa's fulfillment to match a dispatch state. Each step checks first, so it can be repeated. */
export async function syncFulfillment(container: MedusaContainer, dispatch: Dispatch, state: DispatchState): Promise<void> {
  if (state === "picked_up") await ensureShipped(container, dispatch)
  else if (state === "delivered") await ensureDelivered(container, dispatch)
  else if (state === "cancelled") await ensureCancelled(container, dispatch)
}
