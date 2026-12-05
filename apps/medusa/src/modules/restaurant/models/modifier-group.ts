import { model } from "@medusajs/framework/utils"

// A set of choices on a menu item ("Size", "Extra toppings"). min_select > 0
// makes the group required; max_select caps how many may be picked.
export const ModifierGroup = model.define("restaurant_modifier_group", {
  id: model.id({ prefix: "rmodg" }).primaryKey(),
  product_id: model.text().index(),
  name: model.text(),
  min_select: model.number().default(0),
  max_select: model.number().default(1),
  sort_order: model.number().default(0),
})
