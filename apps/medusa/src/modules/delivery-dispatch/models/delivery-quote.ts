import { model } from "@medusajs/framework/utils"

// A courier quote shown to a cart, kept for the audit trail and so dispatch
// books against the exact quote the shopper accepted.
export const DeliveryQuote = model
  .define("delivery_quote", {
    id: model.id({ prefix: "dquo" }).primaryKey(),
    cart_id: model.text(),
    provider: model.text(),
    quote_id: model.text(),
    fee_minor: model.number(),
    currency_code: model.text(),
    expires_at: model.dateTime(),
    eta_minutes: model.number().nullable(),
    location_id: model.text(),
  })
  .indexes([{ on: ["cart_id"] }])
