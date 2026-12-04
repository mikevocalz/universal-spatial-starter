import { model } from "@medusajs/framework/utils"

// What is on: a launch, an exhibition, a showcase. Linked to a Medusa product
// (src/links/ticketing-event-product.ts), as the recipe links TicketProduct to
// Product, so titles, images and collections stay in Medusa.
export const TicketEvent = model
  .define("ticketing_event", {
    id: model.id({ prefix: "tevt" }).primaryKey(),
    business_id: model.text(),
    venue_id: model.text(),
    product_id: model.text().unique(),
    title: model.text(),
    kind: model.enum(["collection_launch", "exhibition", "private_showcase", "vip_evening", "workshop"]),
    status: model.enum(["draft", "on_sale", "closed"]).default("draft"),
  })
  .indexes([{ on: ["business_id"] }, { on: ["venue_id"] }])
