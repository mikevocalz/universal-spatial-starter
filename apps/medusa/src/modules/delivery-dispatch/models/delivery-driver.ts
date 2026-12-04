import { model } from "@medusajs/framework/utils"

// The merchant's own drivers. A display name only: the driver's phone and
// address stay in the merchant's HR systems, not in commerce data.
export const DeliveryDriver = model.define("delivery_driver", {
  id: model.id({ prefix: "ddrv" }).primaryKey(),
  name: model.text(),
  active: model.boolean().default(true),
  location_id: model.text().nullable(),
  /** Deliveries this driver may carry at once (assigned or collected, not yet delivered). */
  max_open_jobs: model.number().default(4),
})
