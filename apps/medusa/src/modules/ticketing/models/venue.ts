import { model } from "@medusajs/framework/utils"

// A place events happen, owned by one business (the Payload organization id
// that the Square binding also uses). Follows the recipe's Venue model
// (https://docs.medusajs.com/resources/recipes/ticket-booking/example, step 2b),
// with the owning business and the stock location the box office sells from.
export const Venue = model
  .define("ticketing_venue", {
    id: model.id({ prefix: "tven" }).primaryKey(),
    business_id: model.text(),
    name: model.text(),
    address: model.text().nullable(),
    time_zone: model.text(),
    /** Medusa stock location of the box office; reports group by it. */
    stock_location_id: model.text().nullable(),
  })
  .indexes([{ on: ["business_id"] }, { on: ["business_id", "name"], unique: true }])
