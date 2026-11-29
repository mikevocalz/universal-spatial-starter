import { Module } from "@medusajs/framework/utils"

import DeliverySlotModuleService from "./service"

// White-glove delivery slots (Prompt 3 section 1: "a custom Medusa module").
// Module definition as in Medusa's docs:
// https://docs.medusajs.com/learn/fundamentals/modules
export const DELIVERY_SLOT_MODULE = "deliverySlot"

export default Module(DELIVERY_SLOT_MODULE, {
  service: DeliverySlotModuleService,
})
