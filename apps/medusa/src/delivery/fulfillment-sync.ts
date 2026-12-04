// Keeps Medusa's fulfillment in step with a dispatch: shipped when the order
// is collected, delivered when it arrives, cancelled when the delivery is.
// Each step reads the fulfillment first, so repeating it changes nothing;
// that is what lets duplicated or replayed provider events be harmless.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  cancelOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import type { DispatchState } from "../modules/delivery-providers/tracking"
import { deliveryNotifier } from "./runtime"

type FulfillmentRow = { id: string; shipped_at?: string | null; delivered_at?: string | null; canceled_at?: string | null; items?: { line_item_id: string; quantity: number }[] | null }

async function fulfillment(container: MedusaContainer, id: string): Promise<FulfillmentRow | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "shipped_at", "delivered_at", "canceled_at", "items.line_item_id", "items.quantity"],
    filters: { id },
  })
  return data[0] as FulfillmentRow | undefined
}

export async function cancelMedusaFulfillment(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  if (!dispatch.fulfillment_id) return
  const f = await fulfillment(container, dispatch.fulfillment_id)
  if (!f || f.canceled_at || f.shipped_at) return
  await cancelOrderFulfillmentWorkflow(container).run({ input: { order_id: dispatch.order_id, fulfillment_id: f.id } })
}

async function orderFacts(container: MedusaContainer, orderId: string): Promise<{ customer_id?: string | null; display_id?: number | null }> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id", "display_id"], filters: { id: orderId } })
  return (data[0] ?? {}) as { customer_id?: string | null; display_id?: number | null }
}

async function ensureShipped(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  if (!dispatch.fulfillment_id) return
  const f = await fulfillment(container, dispatch.fulfillment_id)
  if (!f || f.canceled_at || f.shipped_at) return
  await createOrderShipmentWorkflow(container).run({
    input: {
      order_id: dispatch.order_id,
      fulfillment_id: f.id,
      items: (f.items ?? []).map((i) => ({ id: i.line_item_id, quantity: i.quantity })),
      ...(dispatch.tracking_url && dispatch.provider_delivery_id
        ? { labels: [{ tracking_number: dispatch.provider_delivery_id, tracking_url: dispatch.tracking_url, label_url: dispatch.tracking_url }] }
        : {}),
    },
  })
  const facts = await orderFacts(container, dispatch.order_id)
  await deliveryNotifier(container).notify({
    event: "out_for_delivery",
    orderId: dispatch.order_id,
    occurrenceId: f.id,
    customerId: facts.customer_id ?? null,
    displayId: facts.display_id ?? null,
  })
}

async function ensureDelivered(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  if (!dispatch.fulfillment_id) return
  await ensureShipped(container, dispatch)
  const f = await fulfillment(container, dispatch.fulfillment_id)
  if (!f || f.canceled_at || f.delivered_at) return
  await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: dispatch.order_id, fulfillmentId: f.id } })
  const facts = await orderFacts(container, dispatch.order_id)
  await deliveryNotifier(container).notify({
    event: "delivered",
    orderId: dispatch.order_id,
    occurrenceId: f.id,
    customerId: facts.customer_id ?? null,
    displayId: facts.display_id ?? null,
  })
}

/** Moves Medusa's fulfillment to match a dispatch state. Each step checks first, so it can be repeated. */
export async function syncFulfillment(container: MedusaContainer, dispatch: Dispatch, state: DispatchState): Promise<void> {
  if (state === "picked_up") await ensureShipped(container, dispatch)
  else if (state === "delivered") await ensureDelivered(container, dispatch)
  else if (state === "cancelled" || state === "returned") await cancelMedusaFulfillment(container, dispatch)
}

