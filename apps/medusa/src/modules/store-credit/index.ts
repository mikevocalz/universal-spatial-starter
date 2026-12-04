import { Module } from "@medusajs/framework/utils"

import StoreCreditModuleService from "./service"

// Gift cards and store credit (src/store-credit.ts). Medusa 2.23 has cart and
// order credit lines in core but no balance to draw them from; this module is
// that balance, as an append-only ledger.
export const STORE_CREDIT_MODULE = "storeCredit"

export default Module(STORE_CREDIT_MODULE, {
  service: StoreCreditModuleService,
})
