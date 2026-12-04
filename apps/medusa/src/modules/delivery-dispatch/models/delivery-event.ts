import { model } from "@medusajs/framework/utils"

// The tracking timeline, and the record that makes event handling idempotent:
// one row per provider event id, whatever order or how often it arrives.
// `applied` says whether it moved the dispatch; a late or repeated one did not.
export const DeliveryEvent = model
  .define("delivery_event", {
    id: model.id({ prefix: "devt" }).primaryKey(),
    provider: model.text(),
    provider_event_id: model.text(),
    provider_delivery_id: model.text().nullable(),
    dispatch_id: model.text().nullable(),
    status: model.text(),
    occurred_at: model.dateTime(),
    applied: model.boolean().default(false),
    /** Why it was not applied (stale, unchanged, unmatched), or null. */
    note: model.text().nullable(),
  })
  .indexes([
    { on: ["provider", "provider_event_id"], unique: true },
    { on: ["dispatch_id"] },
    { on: ["provider_delivery_id"] },
  ])
