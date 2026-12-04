import { model } from "@medusajs/framework/utils"

// A person who works for one vendor. A vendor token names this row as its
// actor (actor_type "vendor"), and every /vendors route scopes to its vendor.
export const VendorAdmin = model
  .define("vendor_admin", {
    id: model.id({ prefix: "vadm" }).primaryKey(),
    vendor_id: model.text(),
    email: model.text().unique(),
  })
  .indexes([{ on: ["vendor_id"] }])
