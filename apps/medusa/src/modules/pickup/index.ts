import { Module } from "@medusajs/framework/utils"

import PickupModuleService from "./service"

// Showroom and curbside pickup orders (Medusa module, https://docs.medusajs.com/learn/fundamentals/modules).
export const PICKUP_MODULE = "pickup"

export default Module(PICKUP_MODULE, {
  service: PickupModuleService,
})
