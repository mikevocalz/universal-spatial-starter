import { model } from "@medusajs/framework/utils"

// What the kitchen sees for one order. The order itself stays in Medusa's
// Order module and is the only authoritative order; a ticket is the kitchen's
// view of it, at most one per order (unique order_id).
export const KitchenTicket = model
  .define("kitchen_ticket", {
    id: model.id({ prefix: "ktkt" }).primaryKey(),
    order_id: model.text().unique(),
    display_id: model.number().nullable(),
    customer_id: model.text().nullable(),
    /** The restaurant_location (rloc_…) whose queue the ticket is in. */
    location_id: model.text(),
    fulfillment_mode: model.enum(["dine_in", "takeout", "pickup", "curbside", "delivery"]),
    status: model.enum(["received", "accepted", "preparing", "ready", "handed_off", "rejected", "cancelled"]),
    /** Bumped on every change; staff screens send the version they saw. */
    version: model.number().default(0),
    received_at: model.dateTime(),
    promised_at: model.dateTime().nullable(),
    prep_not_before: model.dateTime().nullable(),
    accepted_at: model.dateTime().nullable(),
    preparing_at: model.dateTime().nullable(),
    ready_at: model.dateTime().nullable(),
    handed_off_at: model.dateTime().nullable(),
    rejected_at: model.dateTime().nullable(),
    cancelled_at: model.dateTime().nullable(),
    /** Why the kitchen rejected or cancelled the order, shown to staff. */
    reason: model.text().nullable(),
    /** Table number, or a short car description for curbside. */
    handoff_detail: model.text().nullable(),
  })
  .indexes([{ on: ["location_id", "status"] }])
