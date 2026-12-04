import { model } from "@medusajs/framework/utils"

// A balance a customer can spend at checkout: a gift card (anyone holding the
// code) or a customer's own store credit (refunds and goodwill). The balance
// is never stored; it is the sum of the account's entries.
export const CreditAccount = model
  .define("credit_account", {
    id: model.id({ prefix: "scacct" }).primaryKey(),
    kind: model.enum(["gift_card", "store_credit"]),
    /** The owner of store credit. Gift cards belong to whoever holds the code. */
    customer_id: model.text().nullable(),
    /** SHA-256 of the normalised gift card code. The code itself is shown once, when it is issued. */
    code_hash: model.text().nullable(),
    code_last4: model.text().nullable(),
    currency_code: model.text(),
    note: model.text().nullable(),
    disabled_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["code_hash"], unique: true, where: "code_hash IS NOT NULL AND deleted_at IS NULL" },
    { on: ["customer_id", "currency_code"], unique: true, where: "kind = 'store_credit' AND deleted_at IS NULL" },
  ])
