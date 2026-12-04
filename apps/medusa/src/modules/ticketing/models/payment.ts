import { model } from "@medusajs/framework/utils"

// A payment the server verified for a hold, one per hold. A Square payment
// pays for one hold only (partial unique index in the constraints migration);
// one Medusa payment can cover several holds when a cart has tickets for more
// than one session.
export const TicketPayment = model
  .define("ticketing_payment", {
    id: model.id({ prefix: "tpay" }).primaryKey(),
    business_id: model.text(),
    hold_id: model.text().unique(),
    provider: model.enum(["square", "medusa"]),
    provider_payment_id: model.text(),
    amount_minor: model.number(),
    currency_code: model.text(),
    refunded_minor: model.number().default(0),
    order_id: model.text().nullable(),
  })
  .indexes([{ on: ["provider", "provider_payment_id"] }, { on: ["order_id"] }])
