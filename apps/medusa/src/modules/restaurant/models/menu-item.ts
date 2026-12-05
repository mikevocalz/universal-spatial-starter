import { model } from "@medusajs/framework/utils"

// A Medusa product sold as a menu item. The product, its variants, prices and
// stock stay in Medusa's Product, Pricing and Inventory modules; this row only
// marks the product as a menu item (so it is added to a bag with its choices)
// and says how long it takes to prepare.
export const MenuItem = model.define("restaurant_menu_item", {
  id: model.id({ prefix: "rmenu" }).primaryKey(),
  product_id: model.text().unique(),
  /** Minutes to prepare; null uses the location's default. */
  prep_minutes: model.number().nullable(),
})
