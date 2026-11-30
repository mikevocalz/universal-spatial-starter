import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows"

const CART_ID = /^cart_[0-9A-Za-z]{10,40}$/
const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Checkout receipt not found")

// The completed cart ID remains the guest capability, as on the Store Cart
// API. This deliberately is not a guest order lookup: no order ID, email,
// address, line items, or shipping details are accepted from the caller.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.set("Cache-Control", "private, no-store")
  const cartId = req.params.id
  if (!cartId || !CART_ID.test(cartId)) throw notFound()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "completed_at", "customer_id", "sales_channel_id"],
    filters: { id: cartId },
  })
  const cart = carts[0]
  if (!cart?.completed_at || !cart.customer_id) throw notFound()

  const context = req as MedusaRequest & {
    auth_context?: { actor_id?: string }
    publishable_key_context?: { sales_channel_ids?: string[] }
  }
  const channels = context.publishable_key_context?.sales_channel_ids
  if (!cart.sales_channel_id || !channels?.includes(cart.sales_channel_id)) throw notFound()

  if (context.auth_context?.actor_id !== cart.customer_id) {
    const owner = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(cart.customer_id).catch(() => null)
    if (owner?.has_account !== false) throw notFound()
  }

  const { data: links } = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cartId },
  })
  const orderId = links[0]?.order_id
  if (links.length !== 1 || !orderId) throw notFound()
  // Use the same authoritative aggregate as Medusa's standard order read.
  const { result: order } = await getOrderDetailWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      fields: ["id", "display_id", "status", "total", "currency_code", "sales_channel_id"],
      filters: { is_draft_order: false, customer_id: cart.customer_id },
    },
  })
  if (order.sales_channel_id !== cart.sales_channel_id) throw notFound()
  res.json({
    order: {
      id: order.id,
      display_id: order.display_id,
      status: order.status,
      payment_status: order.payment_status,
      total: order.total,
      currency_code: order.currency_code,
    },
  })
}
