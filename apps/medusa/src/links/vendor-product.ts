import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"

import MarketplaceModule from "../modules/marketplace"

// One vendor, many products, as in Medusa's marketplace recipe. A product has
// at most one vendor: src/marketplace/vendors.ts refuses a second owner.
export default defineLink(MarketplaceModule.linkable.vendor, {
  linkable: ProductModule.linkable.product,
  isList: true,
})
