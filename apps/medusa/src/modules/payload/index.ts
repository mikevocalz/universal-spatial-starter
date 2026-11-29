import { Module } from "@medusajs/framework/utils"

import PayloadModuleService from "./service"

// Module definition as in Medusa's Payload guide (step 3d).
export const PAYLOAD_MODULE = "payload"

export default Module(PAYLOAD_MODULE, {
  service: PayloadModuleService,
})
