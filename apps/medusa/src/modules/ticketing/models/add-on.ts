import { model } from "@medusajs/framework/utils"

// Parking, coat check, merchandise, food and drink offered with an event.
// Each is an ordinary Medusa product variant with its own inventory; this row
// only says which event offers it.
export const EventAddOn = model
  .define("ticketing_add_on", {
    id: model.id({ prefix: "tadd" }).primaryKey(),
    business_id: model.text(),
    event_id: model.text(),
    product_variant_id: model.text(),
    kind: model.enum(["parking", "coat_check", "merchandise", "food_and_beverage"]),
  })
  .indexes([{ on: ["event_id", "product_variant_id"], unique: true }])
