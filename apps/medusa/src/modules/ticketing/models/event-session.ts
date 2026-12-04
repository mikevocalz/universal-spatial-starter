import { model } from "@medusajs/framework/utils"

// One dated sitting of an event (the recipe keeps these as TicketProduct.dates).
// `capacity` caps everyone admitted across every ticket type; reservations
// lock this row while they count.
export const EventSession = model
  .define("ticketing_session", {
    id: model.id({ prefix: "tses" }).primaryKey(),
    business_id: model.text(),
    event_id: model.text(),
    starts_at: model.dateTime(),
    ends_at: model.dateTime(),
    capacity: model.number(),
    sales_close_at: model.dateTime().nullable(),
    status: model.enum(["scheduled", "cancelled"]).default("scheduled"),
  })
  .indexes([{ on: ["event_id", "starts_at"] }, { on: ["business_id"] }])
