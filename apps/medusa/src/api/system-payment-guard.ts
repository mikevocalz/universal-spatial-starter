import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { readMedusaEnv } from "../env"
import { SYSTEM_PROVIDER_ID } from "../payment-providers"

/**
 * Refuses a payment session on Medusa's system provider outside local
 * development. The payment module registers pp_system_default whatever the
 * config says (@medusajs/payment dist/loaders/providers.js), and that provider
 * authorises without taking money. The seed keeps it off the production
 * region; this stops it even if someone adds it back in the admin.
 */
export function systemPaymentGuard(strict: () => boolean = () => readMedusaEnv().strict) {
  return (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    const body = req.body as { provider_id?: unknown } | undefined
    if (strict() && body?.provider_id === SYSTEM_PROVIDER_ID) {
      return next(new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment provider is not available."))
    }
    next()
  }
}
