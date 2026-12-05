import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

const CART_ID = /^cart_[0-9A-Za-z]{10,40}$/
export const receiptNotFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Checkout receipt not found")

/**
 * The order a completed cart became, for the caller who may see it. The
 * completed cart ID remains the guest capability, as on the Store Cart API;
 * an account's cart needs that customer's bearer token. The cart must belong
 * to a sales channel of the publishable key. Anything else is 404, the same
 * as a cart that does not exist. Used by checkout-status and kitchen-status.
 */
export async function completedCartOrder(req: MedusaRequest, cartId: string | undefined): Promise<{ orderId: string; customerId: string; salesChannelId: string }> {
  if (!cartId || !CART_ID.test(cartId)) throw receiptNotFound()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "completed_at", "customer_id", "sales_channel_id"],
    filters: { id: cartId },
  })
  const cart = carts[0]
  if (!cart?.completed_at || !cart.customer_id) throw receiptNotFound()

  const context = req as MedusaRequest & {
    auth_context?: { actor_id?: string }
    publishable_key_context?: { sales_channel_ids?: string[] }
  }
  const channels = context.publishable_key_context?.sales_channel_ids
  if (!cart.sales_channel_id || !channels?.includes(cart.sales_channel_id)) throw receiptNotFound()

  if (context.auth_context?.actor_id !== cart.customer_id) {
    const owner = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(cart.customer_id).catch(() => null)
    if (owner?.has_account !== false) throw receiptNotFound()
  }

  const { data: links } = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cartId },
  })
  const orderId = links[0]?.order_id
  if (links.length !== 1 || !orderId) throw receiptNotFound()
  return { orderId, customerId: cart.customer_id, salesChannelId: cart.sales_channel_id }
}
