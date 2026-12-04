import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import OwnDriverFulfillmentService from "./service"

// Registered when DELIVERY_OWN_DRIVER_ENABLED=true. Provider id: own-driver_own-driver.
export default ModuleProvider(Modules.FULFILLMENT, {
  services: [OwnDriverFulfillmentService],
})
