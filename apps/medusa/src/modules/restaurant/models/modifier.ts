import { model } from "@medusajs/framework/utils"

// One choice in a modifier group. Prices are integer minor units per currency
// ({ "usd": 150 } is $1.50) so totals are exact; a currency without an entry
// adds nothing.
export const Modifier = model.define("restaurant_modifier", {
  id: model.id({ prefix: "rmod" }).primaryKey(),
  group_id: model.text().index(),
  name: model.text(),
  prices: model.json(),
  /** False when the kitchen has run out ("86'd"): it cannot be chosen or checked out. */
  is_available: model.boolean().default(true),
  sort_order: model.number().default(0),
})
