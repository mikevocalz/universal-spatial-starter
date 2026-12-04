import { model } from "@medusajs/framework/utils"

// One movement of an account's balance: positive adds, negative spends. The
// idempotency key is unique, so the same redemption, refund or issue posted
// twice (a retried request, a redelivered event) lands once.
export const CreditEntry = model
  .define("credit_entry", {
    id: model.id({ prefix: "scent" }).primaryKey(),
    account_id: model.text(),
    amount: model.bigNumber(),
    kind: model.enum(["issue", "redeem", "release", "refund", "adjust"]),
    /** The cart, order or credit line this entry is about. */
    reference: model.text().nullable(),
    idempotency_key: model.text().unique(),
    note: model.text().nullable(),
  })
  .indexes([{ on: ["account_id"] }])
