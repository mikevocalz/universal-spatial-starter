import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import type { Pickup } from "./modules/pickup/service"
import { describePickups, pickups } from "./pickup"

const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")

/**
 * The pickup record of one of this customer's orders, with the location's
 * name and address. No other order data: the order itself is read through
 * GET /store/orders/:id, which has its own owner check.
 */
export async function customerPickup(container: MedusaContainer, orderId: string, customerId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id"], filters: { id: orderId } })
  const order = data[0] as { customer_id?: string | null } | undefined
  if (!order || !customerId || order.customer_id !== customerId) throw notFound()
  const [row] = (await pickups(container).listPickupOrders({ order_id: orderId })) as unknown as Pickup[]
  if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order is not a pickup order.")
  const [described] = await describePickups(container, [row])
  const { needs_transfer: _transfer, fulfillment_id: _fulfillment, order: _order, ...visible } = described!
  return visible
}
