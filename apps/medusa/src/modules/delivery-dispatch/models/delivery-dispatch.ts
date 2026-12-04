import { model } from "@medusajs/framework/utils"

// One courier or driver job for one order's delivery shipping method. The row
// exists before the provider is asked, so a request whose answer is lost is
// still on record ("ambiguous") and cannot be sent a second time by accident.
// The provider is given idempotency_key: the dispatch id for the first
// attempt, a new key only after the provider clearly refused.
export const DeliveryDispatch = model
  .define("delivery_dispatch", {
    id: model.id({ prefix: "ddsp" }).primaryKey(),
    order_id: model.text(),
    /** The order's shipping method this dispatch delivers; one dispatch each. */
    shipping_method_id: model.text(),
    provider: model.enum(["uber-direct", "own-driver"]),
    state: model.enum([
      "pending",
      "dispatching",
      "ambiguous",
      "failed",
      "awaiting_assignment",
      "dispatched",
      "picked_up",
      "delivered",
      "cancelled",
      "returned",
    ]),
    location_id: model.text().nullable(),
    quote_id: model.text().nullable(),
    /** Fee in the currency's minor units, as the provider quoted or charged it. */
    fee_minor: model.number().nullable(),
    currency_code: model.text(),
    provider_delivery_id: model.text().nullable(),
    /** The provider's own last status word (e.g. Uber's "pickup"). */
    provider_status: model.text().nullable(),
    courier_assigned: model.boolean().default(false),
    tracking_url: model.text().nullable(),
    fulfillment_id: model.text().nullable(),
    driver_id: model.text().nullable(),
    /** Sent with every provider request for this attempt; kept when resending after an ambiguous answer. */
    idempotency_key: model.text(),
    attempts: model.number().default(0),
    /** The first provider request: Uber keeps an idempotency key for 6 hours from here. */
    first_attempt_at: model.dateTime().nullable(),
    /** A provider error code or our own; never a response body. */
    last_error: model.text().nullable(),
    /** occurred_at of the last applied event. */
    last_event_at: model.dateTime().nullable(),
    cancel_fee_minor: model.number().nullable(),
    cancel_acknowledged_by: model.text().nullable(),
    /** Own-driver proof of delivery: who received it and when. No images or contact details. */
    proof: model.json().nullable(),
  })
  .indexes([
    { on: ["order_id", "shipping_method_id"], unique: true },
    { on: ["provider", "provider_delivery_id"] },
    { on: ["state"] },
  ])
