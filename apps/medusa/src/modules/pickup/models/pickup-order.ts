import { model } from "@medusajs/framework/utils"

// One order collected at a stock location: from the showroom desk ("pickup")
// or brought to the customer's car ("curbside"). The order, its items, its
// payment and its fulfilment stay in Medusa's Order and Fulfillment modules;
// this row holds only what those do not: where it is collected, the car, and
// how far the handover has got.
export const PickupOrder = model
  .define("pickup_order", {
    id: model.id({ prefix: "pkup" }).primaryKey(),
    order_id: model.text().unique(),
    location_id: model.text(),
    mode: model.enum(["pickup", "curbside"]),
    status: model.enum(["preparing", "ready", "arrived", "collected", "canceled"]).default("preparing"),
    vehicle: model.text().nullable(),
    /** True when the order's stock could not all be reserved at the pickup location and has to be moved there first. */
    needs_transfer: model.boolean().default(false),
    fulfillment_id: model.text().nullable(),
    ready_at: model.dateTime().nullable(),
    arrived_at: model.dateTime().nullable(),
    collected_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["location_id", "status"] }])
