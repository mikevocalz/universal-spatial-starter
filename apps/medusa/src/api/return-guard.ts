import type { AuthenticatedMedusaRequest, MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * POST /store/returns and GET /store/orders/:id are open in Medusa: the order id is the only credential
 * (@medusajs/medusa dist/api/store/returns/route.js, which points to
 * https://docs.medusajs.com/resources/commerce-modules/order/secure-return-creation).
 * (the order route returns the email, address and items to anyone holding the
 * id, @medusajs/medusa dist/api/store/orders/middlewares.js). ATELIER
 * requires the signed-in customer who placed the order. Runs after
 * `authenticate("customer", ["bearer"])`; an order that is not the caller's
 * answers 404, the same as one that does not exist.
 */
export function requireOrderOwner(from: "body" | "params" = "body") {
  return async (request: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    // `authenticate` ran first, so the request carries the customer.
    const req = request as AuthenticatedMedusaRequest
    const orderId = from === "params" ? req.params.id : (req.body as { order_id?: unknown } | undefined)?.order_id
    if (typeof orderId !== "string" || !orderId) return next(new MedusaError(MedusaError.Types.INVALID_DATA, "order_id is required."))
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id"], filters: { id: orderId } })
    const order = data[0] as { customer_id?: string | null } | undefined
    if (!order || order.customer_id !== req.auth_context.actor_id) return next(new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found"))
    next()
  }
}
