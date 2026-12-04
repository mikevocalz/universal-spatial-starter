import { Module } from "@medusajs/framework/utils"

import DeliveryDispatchModuleService from "./service"

// Courier and own-driver dispatch records (PR #129). The fulfillment
// providers themselves are registered with Medusa's Fulfillment Module
// (src/modules/uber-direct-fulfillment, src/modules/own-driver-fulfillment);
// this module keeps what Medusa's fulfillment does not: the dispatch attempt,
// its idempotency, the tracking timeline, quotes and drivers.
export const DELIVERY_DISPATCH_MODULE = "deliveryDispatch"

export default Module(DELIVERY_DISPATCH_MODULE, {
  service: DeliveryDispatchModuleService,
})
