import { model } from "@medusajs/framework/utils"

// A numbered seat in a reserved section (the recipe's row_number plus a seat
// number, which the recipe keeps on the purchase).
export const Seat = model
  .define("ticketing_seat", {
    id: model.id({ prefix: "tseat" }).primaryKey(),
    business_id: model.text(),
    section_id: model.text(),
    row_label: model.text(),
    seat_number: model.text(),
  })
  .indexes([{ on: ["section_id", "row_label", "seat_number"], unique: true }])
