import { Module } from "@medusajs/framework/utils"

import DigitalModuleService from "./service"

// What a customer bought that is not shipped: a file to download or a gift
// card (src/digital.ts). The product, its price and its stock stay in Medusa's
// product module; a variant is digital by its metadata.
export const DIGITAL_MODULE = "digital"

export default Module(DIGITAL_MODULE, {
  service: DigitalModuleService,
})
