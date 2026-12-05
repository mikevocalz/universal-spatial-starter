import { model } from "@medusajs/framework/utils"

// A checkout's claim on a kitchen's stock, from the moment the stock check
// passes until the order's reservations sit at that kitchen. Medusa reserves
// at any stock location of the sales channel and the kitchen ticket moves the
// reservations afterwards (src/workflows/restaurant/create-kitchen-ticket.ts),
// so between the two the claim lives here. Written and read only under the
// kitchen's stock lock (src/restaurant-stock.ts).
export const KitchenStockHold = model.define("kitchen_stock_hold", {
  id: model.id({ prefix: "ksh" }).primaryKey(),
  cart_id: model.text().index(),
  stock_location_id: model.text(),
  inventory_item_id: model.text(),
  /** Inventory units: line quantity times the variant's required quantity. */
  quantity: model.number(),
  /** A checkout that died without compensating stops counting at this time. */
  expires_at: model.dateTime(),
}).indexes([{ on: ["stock_location_id", "inventory_item_id"] }])
