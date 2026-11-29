import { model } from "@medusajs/framework/utils"

// A metro that gets white-glove delivery: which ZIP codes it covers, which
// days crews run, and how far ahead a slot can be booked. Rows, not code, so
// the merchant changes coverage without a release (docs/evidence/P3-0/DECISIONS.md, 7).
export const DeliveryZone = model.define("delivery_zone", {
  id: model.id({ prefix: "dzone" }).primaryKey(),
  name: model.text(),
  /** Three-digit ZIP prefixes, e.g. ["100", "101"]. */
  postal_prefixes: model.json(),
  /** Days crews run, 0 = Sunday ... 6 = Saturday. */
  weekdays: model.json(),
  /** The first bookable day is today plus this many days, in the zone's time zone. */
  lead_days: model.number(),
  /** The last bookable day is today plus this many days. */
  horizon_days: model.number(),
  /** How long a slot stays held for a bag before it is released. */
  hold_minutes: model.number(),
  /** IANA time zone the dates and hours are in. */
  time_zone: model.text(),
})
