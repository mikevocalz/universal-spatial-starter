import { model } from "@medusajs/framework/utils"

// A refund taken against a ticket payment, and the credentials it revoked.
export const TicketRefund = model
  .define("ticketing_refund", {
    id: model.id({ prefix: "tref" }).primaryKey(),
    business_id: model.text(),
    payment_id: model.text(),
    provider_refund_id: model.text().unique(),
    amount_minor: model.number(),
    credential_ids: model.json(),
    staff_user_id: model.text().nullable(),
  })
  .indexes([{ on: ["payment_id"] }])
