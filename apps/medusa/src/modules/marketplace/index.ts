import { Module } from "@medusajs/framework/utils"

import MarketplaceModuleService from "./service"

// Vendors, their people and the commission ledger (PR #132), on the pattern
// of Medusa's marketplace recipe
// (https://docs.medusajs.com/resources/recipes/marketplace/examples/vendors).
export const MARKETPLACE_MODULE = "marketplace"

export default Module(MARKETPLACE_MODULE, { service: MarketplaceModuleService })
