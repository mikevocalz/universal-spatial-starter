import { model } from "@medusajs/framework/utils"

// One local delivery job for one order's own-driver shipping method. It is
// opened when the order is placed and moves forward only: awaiting a driver,
// assigned, collected, delivered (or cancelled before collection).
export const DeliveryDispatch = model
  .define("delivery_dispatch", {
    id: model.id({ prefix: "ddsp" }).primaryKey(),
    order_id: model.text(),
    /** The order's shipping method this dispatch delivers; one dispatch each. */
    shipping_method_id: model.text(),
    provider: model.enum(["own-driver"]),
    state: model.enum(["awaiting_assignment", "assigned", "picked_up", "delivered", "cancelled"]),
    location_id: model.text().nullable(),
    /** IANA zone of the delivery zone that covers the address, for showing times to staff. */
    time_zone: model.text().nullable(),
    fulfillment_id: model.text().nullable(),
    driver_id: model.text().nullable(),
    /** Our own failure code (e.g. fulfillment_failed); never a stack trace. */
    last_error: model.text().nullable(),
    /** occurred_at of the last applied event. */
    last_event_at: model.dateTime().nullable(),
    /** Proof of delivery: who received it and when. No images or contact details. */
    proof: model.json().nullable(),
    /** Medusa user id of the staff member who cancelled it. */
    cancelled_by: model.text().nullable(),
  })
  .indexes([
    { on: ["order_id", "shipping_method_id"], unique: true },
    { on: ["state"] },
    { on: ["driver_id", "state"] },
  ])
