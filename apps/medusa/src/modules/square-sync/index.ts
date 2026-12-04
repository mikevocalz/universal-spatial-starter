import { Module } from "@medusajs/framework/utils"

import SquareSyncModuleService from "./service"

// Square POS synchronization ledger (docs/evidence/MEDUSA-COMPLETE-SQUARE-POS-SYNC/SKILLS.md).
// Square payments stay separate from the Stripe payment provider: this module
// records Square payments and refunds, it never creates or captures one.
export const SQUARE_SYNC_MODULE = "squareSync"

export default Module(SQUARE_SYNC_MODULE, {
  service: SquareSyncModuleService,
})
