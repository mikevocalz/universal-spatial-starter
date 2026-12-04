import { model } from "@medusajs/framework/utils"

// The tracking timeline, and the record that makes each step idempotent: one
// row per event id ("<dispatch>:<stage>"), however often it is sent.
// `applied` says whether it moved the dispatch; a late or repeated one did not.
export const DeliveryEvent = model
  .define("delivery_event", {
    id: model.id({ prefix: "devt" }).primaryKey(),
    dispatch_id: model.text(),
    event_id: model.text(),
    status: model.text(),
    occurred_at: model.dateTime(),
    applied: model.boolean().default(false),
    /** Why it was not applied (stale, unchanged), or null. */
    note: model.text().nullable(),
    /** Medusa user id of the staff member who recorded it. */
    actor_id: model.text().nullable(),
  })
  .indexes([{ on: ["event_id"], unique: true }, { on: ["dispatch_id"] }])
