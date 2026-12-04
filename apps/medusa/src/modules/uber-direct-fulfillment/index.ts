import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import UberDirectFulfillmentService from "./service"

// Registered by medusa-config.ts only when Uber Direct credentials are set
// (src/modules/delivery-providers/config.ts). Provider id: uber-direct_uber-direct.
export default ModuleProvider(Modules.FULFILLMENT, {
  services: [UberDirectFulfillmentService],
})
