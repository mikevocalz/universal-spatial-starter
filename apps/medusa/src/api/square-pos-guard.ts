import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { SQUARE_POS_PROVIDER_ID } from "../modules/square-pos-payment"

/**
 * The Square POS payment provider only records money Square already took at
 * the point of sale (src/modules/square-pos-payment). A shopper never pays
 * through it, so the Store API may not open a session on it, even though it
 * is enabled on the regions mapped to Square locations.
 */
export function refuseStoreSquarePosSession() {
  return (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    const body = req.body as { provider_id?: unknown } | undefined
    if (body?.provider_id === SQUARE_POS_PROVIDER_ID) return next(new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment provider is not available."))
    next()
  }
}

/**
 * A point-of-sale payment is refunded at Square from the point of sale
 * (POST /admin/square-pos/checkouts/:id/refunds), which then records the
 * refund on the order. The Admin refund route would only record it, so it
 * is refused for these payments.
 */
export function refuseAdminSquarePosRefund() {
  return async (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    try {
      const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({ entity: "payment", fields: ["id", "provider_id"], filters: { id: req.params.id as string } })
      if ((data as { provider_id: string }[])[0]?.provider_id === SQUARE_POS_PROVIDER_ID) {
        return next(new MedusaError(MedusaError.Types.NOT_ALLOWED, "Refund this sale from the point of sale; it refunds the money at Square."))
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
