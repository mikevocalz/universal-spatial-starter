import { model } from "@medusajs/framework/utils"

// A seller on the marketplace. It owns products through the vendor-product
// link (src/links/vendor-product.ts) and earns on them at its commission
// rate, in basis points of the line's net amount. Nothing here moves money:
// the ledger records what is owed, and payouts wait for a separately
// reviewed payment architecture (docs/evidence/MEDUSA-COMPLETE-B2B-MARKETPLACE).
export const Vendor = model.define("vendor", {
  id: model.id({ prefix: "vend" }).primaryKey(),
  handle: model.text().unique(),
  name: model.text(),
  /** The marketplace's commission, 0 to 10000 basis points (10000 = 100%). */
  commission_rate_bps: model.number(),
  status: model.enum(["active", "suspended"]).default("active"),
})
