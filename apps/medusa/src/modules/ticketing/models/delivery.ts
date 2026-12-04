import { model } from "@medusajs/framework/utils"

// One ticket delivery per paid hold, written in the same transaction that
// issues the credentials. The dispatch job hands pending rows to whatever
// sender is registered (src/modules/ticketing/delivery.ts); until one is,
// they wait here instead of being lost.
export const TicketDelivery = model
  .define("ticketing_delivery", {
    id: model.id({ prefix: "tdel" }).primaryKey(),
    business_id: model.text(),
    hold_id: model.text().unique(),
    order_id: model.text(),
    email: model.text().nullable(),
    status: model.enum(["pending", "sent", "failed"]),
    attempts: model.number().default(0),
    last_error: model.text().nullable(),
    sent_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["status"] }])
