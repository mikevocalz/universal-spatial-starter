import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"

import { PAYLOAD_MODULE } from "../modules/payload"

// The read-only link from Medusa's Payload guide, step 4a, adopted as written
// (Prompt 3, section 1). Query and the Store API resolve `payload_product` by
// calling the module's `list` with the product ids.
export default defineLink(
  {
    linkable: ProductModule.linkable.product,
    field: "id",
  },
  {
    linkable: {
      serviceName: PAYLOAD_MODULE,
      alias: "payload_product",
      primaryKey: "product_id",
    },
  },
  {
    readOnly: true,
  },
)
