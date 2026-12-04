import { Module } from "@medusajs/framework/utils"

import DeliveryDispatchModuleService from "./service"

// Local delivery records. The own-driver fulfillment provider is registered
// with Medusa's Fulfillment Module (src/modules/own-driver-fulfillment); this
// module keeps what Medusa's fulfillment does not: the job, its driver, the
// tracking timeline and proof of delivery.
export const DELIVERY_DISPATCH_MODULE = "deliveryDispatch"

export default Module(DELIVERY_DISPATCH_MODULE, {
  service: DeliveryDispatchModuleService,
})
