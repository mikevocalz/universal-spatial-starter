import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

const CART_ID = /^cart_[0-9A-Za-z]{10,40}$/
const missing = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")

type RestaurantCart = {
  id: string
  customer_id?: string | null
  completed_at?: Date | string | null
  sales_channel_id?: string | null
  metadata?: Record<string, unknown> | null
}

/** Same ownership and sales-channel requirements as the completed-cart receipt. Guest carts keep their cart capability. */
export async function writableRestaurantCart(req: MedusaRequest, cartId: string | undefined): Promise<RestaurantCart> {
  if (!cartId || !CART_ID.test(cartId)) throw missing()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "customer_id", "completed_at", "sales_channel_id", "metadata"],
    filters: { id: cartId },
  })
  const cart = data[0] as RestaurantCart | undefined
  const context = req as MedusaRequest & {
    auth_context?: { actor_id?: string }
    publishable_key_context?: { sales_channel_ids?: string[] }
  }
  if (!cart?.sales_channel_id || cart.completed_at || !context.publishable_key_context?.sales_channel_ids?.includes(cart.sales_channel_id)) {
    throw missing()
  }
  if (cart.customer_id && context.auth_context?.actor_id !== cart.customer_id) {
    const owner = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(cart.customer_id).catch(() => null)
    if (owner?.has_account !== false) throw missing()
  }
  return cart
}
