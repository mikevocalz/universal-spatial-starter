import { model } from "@medusajs/framework/utils"

// A slot taken by a bag (held, with an expiry) or by an order (confirmed).
// Released rows stay for the audit trail and never count against capacity.
export const DeliveryBooking = model
  .define("delivery_booking", {
    id: model.id({ prefix: "dbook" }).primaryKey(),
    window_id: model.text(),
    /** YYYY-MM-DD in the zone's time zone. */
    slot_date: model.text(),
    cart_id: model.text(),
    order_id: model.text().nullable(),
    schedule_revision: model.number().default(0),
    status: model.enum(["held", "confirmed", "released"]),
    /** When a held booking lapses. Null once confirmed. */
    expires_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["window_id", "slot_date"] }, { on: ["cart_id"] }])
