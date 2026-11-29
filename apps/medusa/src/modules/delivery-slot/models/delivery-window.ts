import { model } from "@medusajs/framework/utils"

// One recurring time window in a zone (8 to 12, for example) and how many
// deliveries a crew can make in it. A bookable slot is a window on a date.
export const DeliveryWindow = model.define("delivery_window", {
  id: model.id({ prefix: "dwin" }).primaryKey(),
  zone_id: model.text().index(),
  label: model.text(),
  start_hour: model.number(),
  end_hour: model.number(),
  capacity: model.number(),
})
