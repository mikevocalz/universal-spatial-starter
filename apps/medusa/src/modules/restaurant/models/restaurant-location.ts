import { model } from "@medusajs/framework/utils"

// A kitchen that takes orders. It is a Medusa stock location (the place stock
// is reserved and fulfilled from) plus what a kitchen needs on top: which
// fulfilment modes it offers, whether it is taking orders right now, and its
// default preparation time.
export const RestaurantLocation = model.define("restaurant_location", {
  id: model.id({ prefix: "rloc" }).primaryKey(),
  /** The Medusa stock location (sloc_…) this kitchen cooks and fulfils from. */
  stock_location_id: model.text().unique(),
  name: model.text(),
  /** FulfillmentMode values this kitchen offers. */
  fulfillment_modes: model.json(),
  /** False while the kitchen is paused (closed, slammed): checkout refuses new orders. */
  accepting_orders: model.boolean().default(true),
  /** Minutes from receipt to ready when a menu item names none. */
  default_prep_minutes: model.number().default(15),
})
