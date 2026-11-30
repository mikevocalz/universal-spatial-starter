// Registered in medusa-config.ts in place of @medusajs/medusa/payment-stripe,
// under the same id, so Medusa still names it pp_stripe_stripe
// (src/payment-providers.ts). Same export shape as @medusajs/payment-stripe
// dist/index.js, with only the card provider.
import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import { AtelierStripeProviderService } from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [AtelierStripeProviderService],
})
